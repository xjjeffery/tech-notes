---
title: 主页
hide:
  - navigation
  - toc
---

<div data-article-stats="false" hidden></div>

<div class="knowledge-home" data-knowledge-graph data-source="assets/data/knowledge-graph.json">
  <header class="garden-intro">
    <div>
      <h1>在代码里，<span>慢慢生长</span></h1>
      <p class="garden-description">记下学过的原理、写过的代码，也留住那些终于想明白的瞬间。</p>
    </div>
    <div class="garden-counts" aria-label="知识库统计"></div>
  </header>
  <section class="garden-workspace" aria-label="知识图谱浏览器">
    <div class="garden-map">
      <div class="garden-toolbar">
        <div class="garden-filters" role="group" aria-label="筛选知识分类"></div>
      </div>
      <div class="garden-canvas">
        <svg class="garden-graph" viewBox="0 0 900 580" role="group" aria-label="三维文章关系图谱，拖动旋转，Shift 加拖动平移，滚轮缩放。可用 Tab 选择节点，回车查看详情"></svg>
        <p class="garden-status" role="status" aria-live="polite">正在连接知识节点…</p>
        <div class="garden-zoom" role="group" aria-label="图谱控制">
          <button type="button" data-zoom="in" aria-label="放大图谱" title="放大图谱"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 5v14M5 12h14"/></svg></button>
          <button type="button" data-zoom="out" aria-label="缩小图谱" title="缩小图谱"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M5 12h14"/></svg></button>
          <button type="button" data-zoom="reset" aria-label="重置图谱视图" title="重置图谱视图"><svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="12" r="6"/><path d="M12 2v4m0 12v4M2 12h4m12 0h4"/></svg></button>
          <button type="button" data-graph-replay aria-label="重新生成图谱" title="重新生成图谱"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M3 11a9 9 0 1 1 2.4 7.2M3 4v7h7"/></svg></button>
          <button type="button" data-graph-motion aria-pressed="false" aria-label="暂停动效" title="暂停动效"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M9 5v14M15 5v14"/></svg></button>
        </div>
        <span class="garden-map-hint">拖动画布 · 滚轮缩放 · 点击节点探索</span>
      </div>
    </div>
    <aside class="garden-detail" id="garden-node-preview" aria-label="知识点预览">
      <button type="button" class="garden-detail-close" aria-label="取消节点选择" hidden>×</button>
      <p class="garden-eyebrow">节点预览</p>
      <div class="garden-detail-body" aria-live="polite"><h2 id="garden-detail-title">从一个知识点开始</h2><p>点击图中的节点，查看笔记摘要与相邻知识点。</p></div>
    </aside>
  </section>
  <noscript><p>开启 JavaScript 即可探索交互图谱，也可以通过顶部 C++ 导航阅读笔记。</p></noscript>
</div>
