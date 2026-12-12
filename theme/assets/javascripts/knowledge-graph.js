// Local SVG renderer with 3D physics, perspective projection and screen-space labels.
(() => {
  let dispose = () => {};
  const NS = 'http://www.w3.org/2000/svg';
  const palette = ['#8fe6ba', '#96baff', '#f4cd8c', '#c3a6ff', '#80e1ed', '#ffa8cb', '#dbec96'];
  const el = (tag, className = '', text = '') => {
    const node = document.createElement(tag);
    node.className = className;
    node.textContent = text;
    return node;
  };
  const svgEl = (tag, attrs = {}) => {
    const node = document.createElementNS(NS, tag);
    Object.entries(attrs).forEach(([name, value]) => node.setAttribute(name, value));
    return node;
  };

  async function initialize() {
    dispose();
    const home = document.querySelector('[data-knowledge-graph]');
    if (!home) return;
    const controller = new AbortController();
    const { signal } = controller;
    let frame = 0;
    dispose = () => { controller.abort(); cancelAnimationFrame(frame); };
    const status = home.querySelector('.garden-status');
    const source = new URL(home.dataset.source, document.baseURI);
    const base = new URL('../../', source);
    const timeout = setTimeout(() => controller.abort(), 10000);
    const readData = async url => {
      const response = await fetch(url, { signal });
      if (!response.ok) throw new Error('Graph unavailable');
      const data = await response.json();
      if (!Array.isArray(data.nodes) || !Array.isArray(data.links)) throw new Error('Invalid graph');
      return data;
    };
    let data;
    try {
      data = await readData(source);
    } catch {
      if (home.isConnected) status.textContent = '图谱暂时无法加载，可以通过顶部 C++ 导航继续阅读。';
      return;
    } finally { clearTimeout(timeout); }
    if (signal.aborted || !home.isConnected) return;

    const nodes = data.nodes;
    if (!nodes.length) { status.textContent = '知识花园等待第一篇笔记。'; return; }
    const byId = new Map(nodes.map(node => [node.id, node]));
    const links = data.links.filter(link => byId.has(link.source) && byId.has(link.target));
    const groups = [...new Set(nodes.map(node => node.group))];
    // The first groups use the palette; later ones get their own hue, so none repeat.
    const colorOf = group => {
      const index = groups.indexOf(group);
      if (index < 0) return '#a7c9ff';
      return palette[index] || `hsl(${(index * 137.5) % 360} 75% 74%)`;
    };
    const groupTitle = group => byId.get(`${group}/index.md`)?.title || (group === 'notes' ? '独立笔记' : group);
    const shortTitle = (title, parent) => title.startsWith(`${parent} `) ? title.slice(parent.length + 1) : title;
    const parentGroups = [...new Set(groups.filter(group => group !== 'notes' && group !== 'root').map(group => group.split('/')[0]))];
    const categoryRows = parentGroups.map(parent => {
      const title = groupTitle(parent);
      const entries = groups.filter(group => group.startsWith(`${parent}/`))
        .map(group => ({ group, title: shortTitle(groupTitle(group), title) }));
      if (nodes.some(node => node.group === parent && node.kind === 'article')) {
        entries.unshift({ group: parent, title: '入门指南' });
      }
      return { title, parent, entries };
    });
    const standalone = groups.filter(group => group === 'notes');
    if (standalone.length) categoryRows.push({ title: parentGroups.length ? '其他' : '分类', parent: 'standalone',
      entries: standalone.map(group => ({ group, title: groupTitle(group) })) });
    const nodePath = node => {
      const directories = node.id.split('/').slice(0, -1);
      let parent = '';
      const titles = directories.map((directory, index) => {
        const title = byId.get(`${directories.slice(0, index + 1).join('/')}/index.md`)?.title || directory;
        const label = shortTitle(title, parent);
        parent = title;
        return label;
      });
      if (node.kind === 'article') titles.push(node.title);
      return titles.join(' / ');
    };
    const dense = nodes.length > 60;
    const reducedMotion = matchMedia('(prefers-reduced-motion: reduce)').matches;
    home.classList.toggle('is-dense', dense);
    home.querySelector('.garden-map-hint').textContent = '拖动旋转 · Shift + 拖动平移 · 滚轮以指针为中心缩放';
    const svg = home.querySelector('.garden-graph');
    const preview = home.querySelector('.garden-detail');
    const closePreview = preview.querySelector('.garden-detail-close');
    const initialDetail = preview.querySelector('.garden-detail-body').cloneNode(true);
    // Decorative stars stay separate from article nodes and never participate in layout.
    const backgroundLayer = svgEl('g', { class: 'garden-background-stars', 'aria-hidden': 'true' });
    const backgroundStars = Array.from({ length: 140 }, () => {
      const star = { x: Math.random(), y: Math.random() };
      star.element = svgEl('circle', { r: .3 + Math.random() * .65, fill: '#c8d8ff', opacity: .15 + Math.random() * .5 });
      backgroundLayer.append(star.element);
      return star;
    });
    const globeLayer = svgEl('g', { class: 'garden-globe', 'aria-hidden': 'true' });
    const edgeLayer = svgEl('g');
    const nodeLayer = svgEl('g');
    svg.replaceChildren(backgroundLayer, globeLayer, edgeLayer, nodeLayer);
    let width = 900, height = 580, fit = 1;
    let zoom = 1, panX = 0, panY = 0, yaw = -.3, pitch = .18;
    let selected = null, hovered = null, selectedParent = 'all', activeGroup = 'all', drag = null;
    let visible = new Set(nodes.map(node => node.id));
    let started = performance.now(), lastTime = started, physicsUntil = started + 10000;
    let paused = reducedMotion, autoRotate = !reducedMotion, dirty = true, lastLabelTime = 0;
    let revealed = reducedMotion ? nodes.length : 0;
    let freeLayout = false, manualUntil = 0, manualAlpha = 0;
    const revealInterval = Math.min(65, 2000 / nodes.length);
    const adjacency = new Map(nodes.map(node => [node.id, new Set()]));
    links.forEach(link => {
      adjacency.get(link.source).add(link.target);
      adjacency.get(link.target).add(link.source);
    });
    const neighbors = node => [...adjacency.get(node.id)].map(id => byId.get(id));
    const metrics = document.createElement('canvas').getContext('2d');
    metrics.font = '12px Inter, sans-serif';

    // Tree layout: the root sits in the middle, each level one shell further out,
    // and children stay inside a cone around their parent's direction.
    const parentId = id => {
      const parts = id.split('/');
      parts.splice(parts[parts.length - 1] === 'index.md' ? -2 : -1);
      return [...parts, 'index.md'].join('/');
    };
    const childrenOf = new Map(nodes.map(node => [node.id, []]));
    const tops = [];
    nodes.filter(node => !node.root).forEach(node => {
      const parent = byId.get(parentId(node.id));
      if (parent && !parent.root) childrenOf.get(parent.id).push(node);
      else tops.push(node);
    });
    const golden = Math.PI * (3 - Math.sqrt(5));
    const unit = v => { const k = Math.hypot(v.x, v.y, v.z) || 1; return { x: v.x / k, y: v.y / k, z: v.z / k }; };
    const radii = [0, 105, 165, 220];
    function place(node, direction, depth) {
      const radius = radii[Math.min(depth, 3)];
      node.target = { x: direction.x * radius, y: direction.y * radius, z: direction.z * radius };
      const children = childrenOf.get(node.id);
      const d = direction;
      const u = unit(Math.abs(d.y) < .9 ? { x: d.z, y: 0, z: -d.x } : { x: 0, y: -d.z, z: d.y });
      const v = { x: d.y * u.z - d.z * u.y, y: d.z * u.x - d.x * u.z, z: d.x * u.y - d.y * u.x };
      children.forEach((child, i) => {
        const tilt = children.length === 1 ? 0 : (depth === 1 ? .85 : .6) * Math.sqrt((i + .6) / children.length);
        const turn = i * golden;
        const side = axis => u[axis] * Math.cos(turn) + v[axis] * Math.sin(turn);
        place(child, unit(Object.fromEntries(['x', 'y', 'z'].map(axis =>
          [axis, d[axis] * Math.cos(tilt) + side(axis) * Math.sin(tilt)]))), depth + 1);
      });
    }
    // Largest branches first; a few top-level branches face the viewer as a ring.
    tops.sort((a, b) => childrenOf.get(b.id).length - childrenOf.get(a.id).length);
    tops.forEach((node, i) => {
      const angle = Math.PI + i / tops.length * Math.PI * 2;
      const y = 1 - 2 * (i + .5) / tops.length, radial = Math.sqrt(1 - y * y);
      place(node, tops.length <= 6
        ? unit({ x: Math.cos(angle), y: Math.sin(angle) * .8, z: i % 2 ? .3 : -.3 })
        : { x: Math.cos(i * golden) * radial, y, z: Math.sin(i * golden) * radial }, 1);
    });
    // Planet layout for large graphs: notes fill a ball, and every directory owns
    // one contiguous region of it, sized by the number of notes inside.
    if (nodes.length > 60) {
      const leavesOf = node => childrenOf.get(node.id).length
        ? childrenOf.get(node.id).flatMap(leavesOf) : [node];
      const total = tops.flatMap(leavesOf).length;
      const points = Array.from({ length: total }, (_, i) => {
        const y = 1 - 2 * (i + .5) / total, radial = Math.sqrt(1 - y * y);
        return { x: Math.cos(i * golden) * radial, y, z: Math.sin(i * golden) * radial };
      });
      const spread = (list, axis) => Math.max(...list.map(p => p[axis])) - Math.min(...list.map(p => p[axis]));
      // Cut the sphere in two along its widest axis until each region has one branch.
      function assign(branches, region, depth) {
        if (!branches.length) return;
        if (branches.length === 1) {
          const node = branches[0], children = childrenOf.get(node.id);
          const mean = unit(region.reduce((sum, p) => ({ x: sum.x + p.x, y: sum.y + p.y, z: sum.z + p.z }), { x: 0, y: 0, z: 0 }));
          // Directories sit inside the ball; notes occupy its outer part at varied depths.
          const radius = children.length ? (depth === 1 ? 95 : 145)
            : 220 * Math.cbrt(.3 + .7 * ((node.id.length * 7919 + node.title.charCodeAt(0) * 31 + region[0].y * 1e4 & 1023) / 1023));
          const d = children.length ? mean : region[0];
          node.target = { x: d.x * radius, y: d.y * radius, z: d.z * radius };
          if (children.length) assign(children, region, depth + 1);
          return;
        }
        const half = Math.ceil(branches.length / 2), first = branches.slice(0, half);
        const axis = ['x', 'y', 'z'].sort((a, b) => spread(region, b) - spread(region, a))[0];
        const sorted = [...region].sort((a, b) => a[axis] - b[axis]);
        const cut = first.flatMap(leavesOf).length;
        assign(first, sorted.slice(0, cut), depth);
        assign(branches.slice(half), sorted.slice(cut), depth);
      }
      assign(tops, points, 1);
    }
    nodes.forEach((node, index) => {
      if (node.root) node.target = { x: 0, y: 0, z: 0 };
      node.x = node.target.x * (reducedMotion ? 1 : .06);
      node.y = node.target.y * (reducedMotion ? 1 : .06);
      node.z = node.target.z * (reducedMotion ? 1 : .06);
      node.vx = node.vy = node.vz = 0;
      node.placed = false;
      node.index = index;
      node.radius = node.root ? 11 : node.kind === 'section' ? 7 : dense ? 3.5 : 5;
      node.labelWidth = metrics.measureText(node.title).width;
      const group = svgEl('g', { class: `garden-node ${node.kind === 'section' ? 'is-section' : ''}`, role: 'button', tabindex: '-1',
        'data-node-id': node.id, 'aria-label': `${node.title}，查看详情`, 'aria-pressed': 'false',
        'aria-controls': 'garden-node-preview', 'aria-expanded': 'false',
        style: `--node-color:${colorOf(node.group)}` });
      const halo = svgEl('circle', { class: 'garden-node-halo', r: node.radius + 6 });
      const dot = svgEl('circle', { class: 'garden-node-dot', r: node.radius });
      const title = svgEl('text');
      title.textContent = node.title;
      group.append(halo, dot, title);
      node.element = group; node.label = title; node.dot = dot; node.halo = halo;
      nodeLayer.append(group);
      group.addEventListener('keydown', event => {
        if (event.key === 'Enter' || event.key === ' ') {
          event.preventDefault(); autoRotate = false; select(node, true);
        }
      }, { signal });
      group.addEventListener('pointerenter', () => { hovered = node; highlight(); }, { signal });
      group.addEventListener('pointerleave', () => { hovered = null; highlight(); }, { signal });
      group.addEventListener('focus', () => {
        hovered = node; autoRotate = false;
        if (node.screen && (node.screen.x < 30 || node.screen.x > width - 30 || node.screen.y < 30 || node.screen.y > height - 30)) {
          panX += width / 2 - node.screen.x; panY += height / 2 - node.screen.y;
        }
        highlight();
      }, { signal });
      group.addEventListener('blur', () => { hovered = null; highlight(); }, { signal });
    });
    links.forEach(link => {
      link.a = byId.get(link.source); link.b = byId.get(link.target);
      link.element = svgEl('line', { class: `garden-link ${link.kind === 'reference' ? 'is-reference' : ''}` });
      edgeLayer.append(link.element);
    });
    // A subtle spherical wireframe supplies depth even for a small knowledge base.
    const wires = [];
    for (let latitude = -2; latitude <= 2; latitude++) {
      const angle = latitude * Math.PI / 6;
      wires.push(Array.from({ length: 65 }, (_, i) => {
        const t = i / 64 * Math.PI * 2;
        return { x: 190 * Math.cos(angle) * Math.cos(t), y: 190 * Math.sin(angle), z: 190 * Math.cos(angle) * Math.sin(t) };
      }));
    }
    for (let longitude = 0; longitude < 5; longitude++) {
      const angle = longitude * Math.PI / 5;
      wires.push(Array.from({ length: 65 }, (_, i) => {
        const t = i / 64 * Math.PI * 2;
        return { x: 190 * Math.cos(t) * Math.cos(angle), y: 190 * Math.sin(t), z: 190 * Math.cos(t) * Math.sin(angle) };
      }));
    }
    wires.forEach(points => {
      points.element = svgEl('path'); globeLayer.append(points.element);
    });

    // Scale and center the visible nodes so they fill the canvas at any rotation.
    let center = { x: 0, y: 0, z: 0 };
    function refit() {
      const shown = nodes.filter(node => visible.has(node.id));
      if (!shown.length) return;
      const middle = axis => shown.length === nodes.length ? 0
        : (Math.min(...shown.map(n => n.target[axis])) + Math.max(...shown.map(n => n.target[axis]))) / 2;
      center = { x: middle('x'), y: middle('y'), z: middle('z') };
      let halfWidth = 40, halfHeight = 40;
      // Measure the real projection over a full turn, so nothing clips while rotating.
      for (let step = 0; step < 36; step++) {
        const turn = step / 36 * Math.PI * 2;
        shown.forEach(({ target }) => {
          const px = target.x - center.x, py = target.y - center.y, pz = target.z - center.z;
          const x = px * Math.cos(turn) + pz * Math.sin(turn), z = -px * Math.sin(turn) + pz * Math.cos(turn);
          const y = py * Math.cos(.18) - z * Math.sin(.18);
          const perspective = 800 / (800 - (py * Math.sin(.18) + z * Math.cos(.18)));
          halfWidth = Math.max(halfWidth, Math.abs(x) * perspective);
          halfHeight = Math.max(halfHeight, Math.abs(y) * perspective);
        });
      }
      fit = Math.max(.1, Math.min(2.6, (width / 2 - 50) / halfWidth, (height / 2 - 32) / halfHeight));
    }
    function project(point) {
      const px = point.x - center.x, py = point.y - center.y, pz = point.z - center.z;
      const x = px * Math.cos(yaw) + pz * Math.sin(yaw);
      const z = -px * Math.sin(yaw) + pz * Math.cos(yaw);
      const y = py * Math.cos(pitch) - z * Math.sin(pitch);
      const depth = py * Math.sin(pitch) + z * Math.cos(pitch);
      const perspective = 800 / (800 - depth);
      return { x: width / 2 + panX + x * perspective * fit * zoom,
        y: height / 2 + panY + y * perspective * fit * zoom, depth, perspective };
    }
    function highlight() {
      // Hover reveals labels; only an explicit selection dims unrelated nodes.
      const focus = selected && visible.has(selected.id) ? selected : null;
      const connected = new Set(focus ? [focus.id, ...adjacency.get(focus.id)] : []);
      nodes.forEach(node => node.element.classList.toggle('is-muted', Boolean(focus) && !connected.has(node.id)));
      links.forEach(link => link.element.classList.toggle('is-muted', Boolean(focus) && link.source !== focus.id && link.target !== focus.id));
      dirty = true; wake();
    }
    function select(node, focusPreview = false) {
      selected = node; autoRotate = false;
      nodes.forEach(item => {
        item.element.classList.toggle('is-selected', item === node);
        item.element.setAttribute('aria-pressed', String(item === node));
        item.element.setAttribute('aria-expanded', String(item === node));
      });
      highlight();
      const detail = home.querySelector('.garden-detail-body');
      closePreview.hidden = !node;
      if (!node) {
        detail.replaceChildren(...Array.from(initialDetail.childNodes, child => child.cloneNode(true)));
        return;
      }
      const kind = el('span', 'garden-node-kind', node.kind === 'section' ? '知识目录' : node.empty ? '待完善笔记' : '学习笔记');
      const breadcrumb = el('p', 'garden-breadcrumb', nodePath(node));
      breadcrumb.setAttribute('aria-label', '知识点路径');
      const title = el('h2', '', node.title);
      title.id = 'garden-detail-title';
      const summary = el('p', '', node.summary || (node.kind === 'section' ? '沿着相邻节点，探索这个主题下的笔记。' : '这篇笔记还在生长中，正文将持续补充。'));
      const read = node.url
        ? el('a', 'garden-read-link', node.kind === 'section' ? '打开目录 ↗' : '阅读笔记 ↗')
        : el('p', 'garden-directory-hint', '该分类还没有目录页，可从下方的相邻知识点开始阅读。');
      if (node.url) read.href = new URL(node.url, base).href;
      const adjacent = neighbors(node), list = el('div', 'garden-neighbors');
      adjacent.forEach(item => {
        const button = el('button', '', item.title); button.type = 'button';
        button.addEventListener('click', () => {
          if (!visible.has(item.id)) {
            const row = categoryRows.find(row => row.entries.some(entry => entry.group === item.group));
            if (parentGroups.includes(item.group) && item.id === `${item.group}/index.md`) {
              selectedParent = item.group; activeGroup = 'all';
            } else {
              selectedParent = row?.parent || 'all'; activeGroup = row ? item.group : 'all';
            }
            filter();
          }
          select(item);
        }, { signal });
        list.append(button);
      });
      detail.replaceChildren(breadcrumb, kind, title, summary, read, el('h3', '', `相邻知识点 · ${adjacent.length}`), list);
      if (focusPreview) closePreview.focus({ preventScroll: true });
    }
    function dismissPreview() {
      const origin = selected;
      hovered = null;
      select(null);
      if (origin && visible.has(origin.id)) origin.element.focus({ preventScroll: true });
    }
    closePreview.addEventListener('click', dismissPreview, { signal });
    preview.addEventListener('keydown', event => {
      if (event.key === 'Escape') { event.preventDefault(); event.stopPropagation(); dismissPreview(); }
    }, { signal });
    const counts = home.querySelector('.garden-counts');
    counts.replaceChildren();
    [[nodes.filter(node => node.kind === 'article').length, '篇笔记'], [links.length, '条连接'], [groups.filter(group => group.includes('/')).length, '个分类']].forEach(([count, label]) => {
      const item = el('div'); item.append(el('strong', '', String(count).padStart(2, '0')), el('span', '', label)); counts.append(item);
    });
    const filters = home.querySelector('.garden-filters');
    filters.replaceChildren();
    const picker = el('details', 'garden-category-picker');
    const pickerToggle = el('summary', 'garden-category-toggle');
    const pickerLabel = el('span', 'garden-category-label', '选择父类');
    const chevron = svgEl('svg', { viewBox: '0 0 24 24', 'aria-hidden': 'true', class: 'garden-category-chevron' });
    chevron.append(svgEl('path', { d: 'm6 9 6 6 6-6' }));
    pickerToggle.append(pickerLabel, chevron);
    const panel = el('div', 'garden-category-panel');
    panel.id = 'garden-category-panel';
    panel.append(el('p', 'garden-category-caption', '选择父类'));
    pickerToggle.setAttribute('aria-controls', panel.id);
    picker.append(pickerToggle, panel);
    const subcategories = el('div', 'garden-subcategories');
    subcategories.setAttribute('role', 'group');
    const categoryButton = (group, title, parent = '') => {
      const count = group === 'all' ? nodes.length : nodes.filter(node => node.group === group).length;
      const button = el('button', '', title);
      button.type = 'button';
      button.dataset.group = group;
      button.setAttribute('aria-label', `${parent ? `${parent} / ` : ''}${title}，${count} 个知识点`);
      button.style.setProperty('--node-color', colorOf(group));
      button.append(el('span', 'garden-filter-count', String(count)));
      button.addEventListener('click', () => {
        if (group === 'all') { selectedParent = 'all'; }
        activeGroup = group; autoRotate = false; picker.open = false; filter();
      }, { signal });
      return button;
    };
    filters.append(categoryButton('all', '全部知识'), picker, subcategories);
    categoryRows.forEach(row => {
      const option = el('button', 'garden-parent-option', row.title);
      option.type = 'button';
      option.dataset.parentOption = row.parent;
      option.setAttribute('aria-label', `选择父类 ${row.title}，${row.entries.length} 个子类`);
      option.append(el('span', 'garden-category-total', `${row.entries.length} 类`));
      option.addEventListener('click', () => {
        selectedParent = row.parent; activeGroup = 'all'; autoRotate = false;
        picker.open = false; filter(); pickerToggle.focus({ preventScroll: true });
      }, { signal });
      panel.append(option);
    });
    picker.addEventListener('toggle', () => pickerToggle.setAttribute('aria-expanded', String(picker.open)), { signal });
    picker.addEventListener('keydown', event => {
      if (event.key === 'Escape') {
        event.preventDefault(); event.stopPropagation(); picker.open = false; pickerToggle.focus();
      }
    }, { signal });
    document.addEventListener('pointerdown', event => {
      if (picker.open && !picker.contains(event.target)) picker.open = false;
    }, { signal });
    let renderedParent = null;
    function filter() {
      const row = categoryRows.find(row => row.parent === selectedParent);
      const parentGroups = new Set(row?.entries.map(entry => entry.group) || []);
      const inParent = node => selectedParent === 'all' || parentGroups.has(node.group) || node.id === `${selectedParent}/index.md`;
      visible = new Set(nodes.filter(node => inParent(node) && (activeGroup === 'all' || node.group === activeGroup)).map(node => node.id));
      hovered = null;
      if (selected && !visible.has(selected.id)) select(null);
      if (renderedParent !== selectedParent) {
        subcategories.replaceChildren();
        subcategories.hidden = !row;
        if (row) {
          subcategories.setAttribute('aria-label', `${row.title} 子类`);
          const all = el('button', '', '全部子类');
          all.type = 'button'; all.dataset.parentAll = 'true';
          all.style.setProperty('--node-color', '#a7c9ff');
          all.addEventListener('click', () => { activeGroup = 'all'; autoRotate = false; filter(); }, { signal });
          subcategories.append(all, ...row.entries.map(entry => categoryButton(entry.group, entry.title, row.title)));
        }
        renderedParent = selectedParent;
      }
      filters.querySelectorAll('button[data-group]').forEach(button => button.setAttribute('aria-pressed', String(
        button.dataset.group === 'all' ? selectedParent === 'all' : activeGroup === button.dataset.group)));
      subcategories.querySelector('[data-parent-all]')?.setAttribute('aria-pressed', String(activeGroup === 'all'));
      panel.querySelectorAll('[data-parent-option]').forEach(option => option.setAttribute('aria-pressed', String(option.dataset.parentOption === selectedParent)));
      pickerLabel.textContent = row?.title || '选择父类';
      pickerToggle.title = row?.title || '选择父类';
      pickerToggle.setAttribute('aria-label', row ? `选择父类，当前为 ${row.title}` : '选择父类');
      pickerToggle.setAttribute('aria-expanded', String(picker.open));
      status.textContent = visible.size ? '' : '这个分类暂时没有知识点。';
      zoom = 1; panX = panY = 0;
      refit();
      highlight();
    }

    // Convert a screen-plane displacement back to world space at the node's depth.
    function viewOffset(node, dx, dy) {
      const k = Math.max(.01, fit * zoom * project(node).perspective);
      const sy = dy / k * Math.cos(pitch), sz = -dy / k * Math.sin(pitch);
      return { x: dx / k * Math.cos(yaw) - sz * Math.sin(yaw), y: sy,
        z: dx / k * Math.sin(yaw) + sz * Math.cos(yaw) };
    }
    function beginNodeDrag(node) {
      if (!freeLayout) {
        // User manipulation ends the guided sphere assembly. Springs preserve
        // current edge lengths, not each node's original world coordinates.
        nodes.forEach(item => {
          if (item.index >= revealed) Object.assign(item, item.target);
        });
        revealed = nodes.length;
        started = performance.now() - nodes.length * revealInterval - 300;
        links.forEach(link => {
          link.restLength = Math.max(40, Math.hypot(link.a.x - link.b.x, link.a.y - link.b.y, link.a.z - link.b.z));
        });
        freeLayout = true;
      }
      nodes.forEach(item => {
        item.placed = false;
        item.vx = item.vy = item.vz = 0;
      });
      // Keep the last dropped node where the user put it. A subsequent node drag
      // frees earlier placements so they can respond to the new forces.
      node.placed = true;
      manualAlpha = 1;
      manualUntil = performance.now() + 4500;
    }
    function physics(dt) {
      const active = nodes.slice(0, revealed).filter(node => !freeLayout || visible.has(node.id));
      const activeIds = new Set(active.map(node => node.id));
      const fixed = node => drag?.node === node || (freeLayout && node.placed) || Boolean(node.root);
      const heat = freeLayout ? manualAlpha : 1;
      if (!freeLayout) active.forEach(node => {
        if (fixed(node)) return;
        node.vx += (node.target.x - node.x) * .012 * dt;
        node.vy += (node.target.y - node.y) * .012 * dt;
        node.vz += (node.target.z - node.z) * .012 * dt;
      });
      for (let i = 0; i < active.length; i++) {
        const a = active[i];
        for (let j = i + 1; j < active.length; j++) {
          const b = active[j];
          const dx = a.x - b.x, dy = a.y - b.y, dz = a.z - b.z;
          const distance = Math.max(.1, Math.hypot(dx, dy, dz));
          const minimum = a.radius + b.radius + 13;
          const force = (90 / (distance * distance + 30) + Math.max(0, minimum - distance) * .08) * dt * heat;
          const fx = dx / distance * force, fy = dy / distance * force, fz = dz / distance * force;
          if (!fixed(a)) { a.vx += fx; a.vy += fy; a.vz += fz; }
          if (!fixed(b)) { b.vx -= fx; b.vy -= fy; b.vz -= fz; }
        }
      }
      links.forEach(link => {
        const a = link.a, b = link.b;
        if (!activeIds.has(a.id) || !activeIds.has(b.id)) return;
        const dx = b.x - a.x, dy = b.y - a.y, dz = b.z - a.z;
        const distance = Math.max(1, Math.hypot(dx, dy, dz));
        const strength = freeLayout ? .025 / Math.sqrt(Math.max(adjacency.get(a.id).size, adjacency.get(b.id).size, 1)) : .00065;
        const heldEdge = drag?.moved && (drag.node === a || drag.node === b);
        const force = (distance - (freeLayout ? link.restLength : 110)) * strength * (heldEdge ? 1.5 : 1) * dt * heat;
        if (!fixed(a)) { a.vx += dx / distance * force; a.vy += dy / distance * force; a.vz += dz / distance * force; }
        if (!fixed(b)) { b.vx -= dx / distance * force; b.vy -= dy / distance * force; b.vz -= dz / distance * force; }
      });
      // During a drag, visible stars also collide in the screen plane. A star
      // behind the dragged one must still visibly move out of the pointer's way.
      if (freeLayout && drag?.node && drag.moved) {
        const held = drag.node, p = project(held);
        active.forEach(node => {
          if (fixed(node)) return;
          const other = project(node);
          const dx = other.x - p.x, dy = other.y - p.y;
          const distance = Math.max(.1, Math.hypot(dx, dy));
          const minimum = (held.drawRadius || held.radius) + (node.drawRadius || node.radius) + 10;
          if (distance >= minimum) return;
          const push = (minimum - distance) * .4 * dt;
          const offset = viewOffset(node, (distance > .1 ? dx / distance : 1) * push, dy / distance * push);
          node.vx += offset.x; node.vy += offset.y; node.vz += offset.z;
        });
      }
      active.forEach(node => {
        if (fixed(node)) return;
        const damping = Math.pow(freeLayout ? .8 : .83, dt);
        node.vx *= damping; node.vy *= damping; node.vz *= damping;
        const speed = Math.hypot(node.vx, node.vy, node.vz);
        if (speed > 8) { node.vx *= 8 / speed; node.vy *= 8 / speed; node.vz *= 8 / speed; }
        node.x += node.vx * dt; node.y += node.vy * dt; node.z += node.vz * dt;
      });
      if (freeLayout && !drag?.node) manualAlpha *= Math.pow(.98, dt);
    }

    function labels() {
      const focus = hovered || selected;
      const connected = new Set(focus ? adjacency.get(focus.id) : []);
      const candidates = nodes.filter(node => node.index < revealed && visible.has(node.id) && node.screen &&
        (node.kind === 'section' || !dense || zoom >= 1.45 || activeGroup !== 'all' || selectedParent !== 'all' || node === focus || connected.has(node.id)))
        .sort((a, b) => {
          const priority = node => (node === focus ? 10000 : 0) + (node === selected ? 5000 : 0) + (node.root ? 2000 : 0) +
            (node.kind === 'section' ? 600 : 0) + (connected.has(node.id) ? 300 : 0) + node.screen.depth;
          return priority(b) - priority(a);
        });
      const occupied = [];
      const dots = nodes.filter(node => node.index < revealed && visible.has(node.id) && node.screen)
        .map(({ screen, drawRadius: r }) => ({ x: screen.x - r, y: screen.y - r, w: r * 2, h: r * 2 }));
      const overlaps = (box, w, h, other) => box.x < other.x + other.w + 2 && box.x + w + 2 > other.x &&
        box.y < other.y + other.h + 2 && box.y + h + 2 > other.y;
      nodes.forEach(node => node.element.classList.remove('show-label'));
      candidates.forEach(node => {
        const { x, y } = node.screen;
        const w = node.labelWidth + 8, h = 19, r = node.drawRadius + 7;
        // Try multiple screen-space positions. Font size stays fixed while geometry expands.
        const positions = [
          { x: x - w / 2, y: y + r }, { x: x - w / 2, y: y - r - h },
          { x: x + r, y: y - h / 2 }, { x: x - r - w, y: y - h / 2 },
        ];
        const free = positions.filter(box => box.x > 5 && box.x + w < width - 5 && box.y > 5 && box.y + h < height - 35 &&
          !occupied.some(other => overlaps(box, w, h, other)));
        // Prefer a spot clear of every dot; directory names may overlap one if they must.
        const box = free.find(box => !dots.some(dot => overlaps(box, w, h, dot))) || (node.kind === 'section' ? free[0] : null);
        if (!box) return;
        occupied.push({ ...box, w, h });
        node.label.setAttribute('x', box.x + w / 2 - x);
        node.label.setAttribute('y', box.y + 13 - y);
        node.element.classList.add('show-label');
      });
    }
    function render(now) {
      nodes.forEach(node => {
        const active = node.index < revealed && visible.has(node.id);
        node.element.toggleAttribute('hidden', !active);
        node.element.setAttribute('tabindex', active ? '0' : '-1');
        if (!active) return;
        const p = project(node); node.screen = p;
        const age = reducedMotion ? 1 : Math.min(1, Math.max(0, (now - started - node.index * revealInterval) / 260));
        node.drawRadius = node.radius * Math.max(.7, Math.min(1.4, p.perspective)) * Math.min(1.3, Math.sqrt(zoom));
        node.dot.setAttribute('r', node.drawRadius);
        node.halo.setAttribute('r', node.drawRadius + 5);
        node.element.setAttribute('transform', `translate(${p.x} ${p.y})`);
        // Depth is conveyed by perspective and size, keeping every unselected star bright.
        node.element.style.opacity = age * (node.element.classList.contains('is-muted') ? .2 : 1);
        node.element.dataset.depth = p.depth.toFixed(2);
      });
      links.forEach(link => {
        const active = link.a.index < revealed && link.b.index < revealed && visible.has(link.source) && visible.has(link.target);
        link.element.toggleAttribute('hidden', !active);
        if (!active) return;
        const a = link.a.screen, b = link.b.screen;
        Object.entries({ x1: a.x, y1: a.y, x2: b.x, y2: b.y }).forEach(([key, value]) => link.element.setAttribute(key, value));
        link.element.style.opacity = link.element.classList.contains('is-muted') ? .1 : 1;
      });
      wires.forEach(points => {
        const path = points.map((point, index) => { const p = project(point); return `${index ? 'L' : 'M'}${p.x.toFixed(1)},${p.y.toFixed(1)}`; }).join('');
        points.element.setAttribute('d', path);
      });
      // Painter's order makes the front hemisphere occlude the back hemisphere.
      // Moving a focused SVG element in the DOM would discard keyboard focus.
      if (!nodeLayer.contains(document.activeElement)) {
        nodes.filter(node => node.index < revealed).sort((a, b) => (a.screen?.depth || 0) - (b.screen?.depth || 0)).forEach(node => nodeLayer.append(node.element));
      }
      if (dirty || now - lastLabelTime > 90) { labels(); lastLabelTime = now; }
      svg.dataset.zoom = zoom.toFixed(4);
      svg.dataset.panX = panX.toFixed(3); svg.dataset.panY = panY.toFixed(3);
      svg.dataset.revealed = revealed;
      const draggingNode = Boolean(drag?.node && drag.moved);
      const settling = freeLayout ? !paused && !reducedMotion && now < manualUntil : !paused && now < physicsUntil;
      svg.dataset.state = draggingNode ? 'dragging' : revealed < nodes.length ? 'entering' : settling ? 'settling' : 'settled';
      svg.dataset.layout = freeLayout ? 'free' : 'sphere';
      globeLayer.style.visibility = freeLayout ? 'hidden' : '';
      dirty = false;
    }
    function tick(now) {
      frame = 0;
      if (signal.aborted || !home.isConnected || document.hidden) return;
      const dt = Math.min(2, Math.max(.1, (now - lastTime) / 16.667));
      lastTime = now;
      const draggingNode = Boolean(drag?.node && drag.moved);
      if (!paused) {
        revealed = reducedMotion || freeLayout ? nodes.length : Math.min(nodes.length, 1 + Math.floor((now - started) / revealInterval));
        if (autoRotate && !hovered && !drag && revealed === nodes.length) yaw += .0015 * dt;
      }
      const simulating = freeLayout
        ? draggingNode || (!paused && !reducedMotion && now < manualUntil)
        : !paused && now < physicsUntil;
      if (simulating) physics(dt);
      render(now);
      if (draggingNode || (!paused && (revealed < nodes.length || simulating || autoRotate))) frame = requestAnimationFrame(tick);
    }
    function wake() {
      if (!frame && !signal.aborted && !document.hidden) { lastTime = performance.now(); frame = requestAnimationFrame(tick); }
    }
    const point = event => new DOMPoint(event.clientX, event.clientY).matrixTransform(svg.getScreenCTM().inverse());
    let pointer = null;
    function scale(factor, anchor = pointer || { x: width / 2, y: height / 2 }) {
      const previous = zoom;
      zoom = Math.max(.4, Math.min(8, zoom * factor));
      const ratio = zoom / previous;
      panX = anchor.x - width / 2 - (anchor.x - width / 2 - panX) * ratio;
      panY = anchor.y - height / 2 - (anchor.y - height / 2 - panY) * ratio;
      autoRotate = false; dirty = true;
      // Render the anchor transform immediately, before any subsequent physics step.
      render(performance.now()); wake();
    }
    svg.addEventListener('wheel', event => {
      event.preventDefault(); pointer = point(event); scale(Math.exp(-event.deltaY * .0015), pointer);
    }, { passive: false, signal });
    home.querySelectorAll('[data-zoom]').forEach(button => button.addEventListener('click', () => {
      if (button.dataset.zoom === 'reset') { zoom = 1; panX = panY = 0; yaw = -.3; pitch = .18; dirty = true; wake(); }
      else scale(button.dataset.zoom === 'in' ? 1.25 : .8);
    }, { signal }));
    svg.addEventListener('pointerdown', event => {
      if (event.button !== 0 || drag) return;
      const position = point(event);
      const node = byId.get(event.target.closest('[data-node-id]')?.dataset.nodeId);
      drag = { id: event.pointerId, start: position, last: position, moved: false, node, pan: event.shiftKey };
      autoRotate = false; svg.setPointerCapture(event.pointerId);
    }, { signal });
    svg.addEventListener('pointermove', event => {
      pointer = point(event);
      if (!drag || event.pointerId !== drag.id) return;
      const p = pointer;
      const previouslyMoved = drag.moved;
      if (Math.hypot(p.x - drag.start.x, p.y - drag.start.y) > 4) drag.moved = true;
      if (drag.moved && !previouslyMoved && drag.node) beginNodeDrag(drag.node);
      if (drag.moved) {
        const dx = p.x - drag.last.x, dy = p.y - drag.last.y;
        if (drag.node) {
          const offset = viewOffset(drag.node, dx, dy);
          drag.node.x += offset.x; drag.node.y += offset.y; drag.node.z += offset.z;
          drag.node.vx = drag.node.vy = drag.node.vz = 0;
          manualAlpha = 1; manualUntil = performance.now() + 4500;
        } else if (drag.pan) { panX += dx; panY += dy; }
        else { yaw += dx * .006; pitch = Math.max(-1.4, Math.min(1.4, pitch - dy * .006)); }
        dirty = true; wake();
      }
      drag.last = p;
    }, { signal });
    const endDrag = event => {
      if (!drag || event.pointerId !== drag.id) return;
      if (event.type === 'pointerup' && !drag.moved) select(drag.node === selected ? null : drag.node || null);
      if (drag.node && drag.moved) manualUntil = performance.now() + 4500;
      drag = null;
      if (svg.hasPointerCapture(event.pointerId)) svg.releasePointerCapture(event.pointerId);
      dirty = true; wake();
    };
    svg.addEventListener('pointerup', endDrag, { signal });
    svg.addEventListener('pointercancel', endDrag, { signal });
    svg.addEventListener('lostpointercapture', () => { drag = null; }, { signal });
    svg.addEventListener('keydown', event => {
      if (event.key === 'Escape') { hovered = null; select(null); }
    }, { signal });
    const motion = home.querySelector('[data-graph-motion]');
    function motionButton() {
      const label = paused ? '继续动效' : '暂停动效';
      const icon = svgEl('svg', { viewBox: '0 0 24 24', 'aria-hidden': 'true' });
      icon.append(svgEl('path', { d: paused ? 'm8 5 11 7-11 7V5Z' : 'M9 5v14M15 5v14' }));
      motion.replaceChildren(icon);
      motion.setAttribute('aria-label', label);
      motion.setAttribute('title', label);
      motion.setAttribute('aria-pressed', String(paused));
    }
    motion.addEventListener('click', () => {
      paused = !paused; autoRotate = !paused && !reducedMotion;
      if (!paused) {
        // Resume the reveal timeline from where it stopped.
        started = performance.now() - Math.max(0, revealed - 1) * revealInterval;
        if (freeLayout) { manualUntil = performance.now() + 3500; manualAlpha = .7; }
        else physicsUntil = performance.now() + 3500;
      }
      motionButton(); dirty = true; wake();
    }, { signal });
    home.querySelector('[data-graph-replay]').addEventListener('click', () => {
      started = performance.now(); physicsUntil = started + 10000;
      freeLayout = false; manualUntil = 0; manualAlpha = 0;
      zoom = 1; panX = panY = 0; yaw = -.3; pitch = .18;
      revealed = reducedMotion ? nodes.length : 0; paused = reducedMotion; autoRotate = !reducedMotion;
      nodes.forEach(node => {
        node.x = node.target.x * (reducedMotion ? 1 : .06);
        node.y = node.target.y * (reducedMotion ? 1 : .06);
        node.z = node.target.z * (reducedMotion ? 1 : .06);
        node.vx = node.vy = node.vz = 0; node.placed = false;
      });
      motionButton(); dirty = true; wake();
    }, { signal });
    const resize = () => {
      width = svg.clientWidth; height = svg.clientHeight;
      if (!width || !height) return;
      svg.setAttribute('viewBox', `0 0 ${width} ${height}`);
      home.querySelector('.garden-map').style.setProperty('--garden-toolbar-height', `${home.querySelector('.garden-toolbar').offsetHeight}px`);
      home.querySelector('.garden-map').style.setProperty('--garden-menu-height', `${Math.max(90, height - 20)}px`);
      const count = Math.min(140, Math.max(40, Math.floor(width * height / 6500)));
      backgroundStars.forEach((star, index) => {
        star.element.setAttribute('cx', star.x * width);
        star.element.setAttribute('cy', star.y * height);
        star.element.style.display = index < count ? '' : 'none';
      });
      refit();
      dirty = true; wake();
    };
    const observer = new ResizeObserver(resize); observer.observe(svg);
    signal.addEventListener('abort', () => { observer.disconnect(); cancelAnimationFrame(frame); }, { once: true });
    document.addEventListener('visibilitychange', () => {
      if (document.hidden) { cancelAnimationFrame(frame); frame = 0; }
      else { dirty = true; wake(); }
    }, { signal });
    motionButton(); resize(); filter(); wake();
  }
  if (typeof document$ !== 'undefined') document$.subscribe(initialize);
  else if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', initialize, { once: true });
  else initialize();
})();