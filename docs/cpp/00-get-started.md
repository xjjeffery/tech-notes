# Get started

工欲善其事，必先利其器。在正式开始 C++ 的学习之前，我们首先需要搭建一个合适的开发环境。

由于笔者此前的 C++ 开发经历主要集中在 Linux 平台，并未在 Windows 平台下进行过 C++ 开发。同时，出于个人开发习惯，以及 Linux 在开发工具链、系统编程等方面的便利性，本专栏中的所有示例代码、编译调试及实践操作均基于 Linux 环境展开。

当然，如果你正在使用 Windows 系统，也完全不必担心。我们不需要为了学习 C++ 而更换操作系统，也不必额外安装 VMware 等传统虚拟机软件。

Windows 为我们提供了一个非常不错的选择 —— **WSL（Windows Subsystem for Linux，适用于 Linux 的 Windows 子系统）**。借助 WSL，我们可以在保留 Windows 日常使用环境的同时，直接使用 Linux 的开发工具和命令行环境。

!!! note "关于开发环境"

    本专栏统一使用 Ubuntu 作为 Linux 发行版，如果你已经拥有可用的 Linux 开发环境，可以直接跳过 WSL 安装部分。

## WSL 安装

### 什么是 WSL

WSL（Windows Subsystem for Linux，适用于 Linux 的 Windows 子系统）是微软提供的一项技术，它允许我们在 Windows 系统中直接运行 Linux 环境，而无须单独安装 VMware、VirtualBox 等传统虚拟机软件，也无须配置 Windows 和 Linux 双系统。

借助 WSL，我们可以在保留 Windows 日常使用环境的同时，
使用 Linux 下的各种开发工具，例如 GCC、GDB、CMake、Git 等。

目前，WSL 有两个主要版本：

| 对比项             | WSL 1                    | WSL 2           |
| :----------------- | :----------------------- | :-------------- |
| 实现方式           | 系统调用转换层           | 轻量级虚拟机    |
| Linux 内核         | 无完整 Linux 内核        | 完整 Linux 内核 |
| 系统调用兼容性     | 部分兼容                 | 更完整的兼容性  |
| Linux 文件系统性能 | 相对较低                 | 较高            |
| Docker 支持        | 不支持原生 Docker Engine | 支持            |

!!! tip "版本选择"

    对于 C++ 开发，尤其是后续涉及 Linux 系统编程、并发编程以及网络编程等内容时，推荐使用 **WSL 2**。本专栏也将以 WSL 2 作为 Windows 用户的 Linux 开发环境。

### 安装前的准备

在安装 WSL 之前，请确保你的计算机满足以下条件：

- Windows 10 2004（内部版本 19041）及以上版本，或 Windows 11。
- CPU 支持硬件虚拟化，并且已在 BIOS/UEFI 中启用。
- 具有管理员权限。
- 具有可用的网络连接。

可以通过 `Win + R` 打开运行窗口，输入 `winver`，
查看当前 Windows 系统的版本。

也可以通过任务管理器查看虚拟化是否已经启用：

1. 使用 `Ctrl + Shift + Esc` 打开任务管理器。
2. 切换至「性能」选项卡。
3. 选择「CPU」。
4. 查看「虚拟化」是否显示为「已启用」。

!!! note

    如果虚拟化未启用，需要进入计算机的 BIOS/UEFI 进行设置。不同厂商的计算机设置方式可能有所不同，对应的选项通常为 Intel VT-x、Intel Virtualization Technology、AMD-V 或 SVM Mode。

### 安装 WSL

微软已经提供了非常方便的 WSL 安装方式，只需要通过几条命令即可完成整个安装过程。

首先，以管理员身份打开 PowerShell。

#### 查看可用的 Linux 发行版

执行以下命令，查看当前可以安装的 Linux 发行版：

``` powershell
wsl --list --online
```

其中包含 Ubuntu、Debian 等不同的 Linux 发行版，我们可以根据自己的需求进行选择。

本专栏以 **Ubuntu 22.04 LTS** 作为主要开发环境。

#### 安装指定的 Linux 发行版

执行以下命令：

``` powershell
wsl --install -d Ubuntu-22.04
```

该命令会自动完成 WSL 所需组件的配置，
并下载安装指定的 Ubuntu 发行版。

如果没有特殊的版本要求，也可以直接执行：

``` powershell
wsl --install
```

该命令默认安装 Ubuntu 发行版。

安装过程中如果系统提示需要重新启动计算机，
请按照提示完成重启。

!!! tip "下载进度长时间停留在 0%"

    如果安装过程中下载进度长时间没有变化，
    可以尝试使用以下命令进行安装：

    ``` powershell
    wsl --install --web-download -d Ubuntu-22.04
    ```

### 初始化 Ubuntu

安装完成后，可以通过 Windows 开始菜单找到并打开 Ubuntu，
也可以在 PowerShell 中执行以下命令：

``` powershell
wsl -d Ubuntu-22.04
```

首次启动 Ubuntu 时，系统会进行初始化，
并要求我们创建一个 Linux 用户，设置用户名和密码。

根据终端提示完成以下操作即可：

1. 输入用户名。
2. 输入密码。
3. 再次输入密码进行确认。

!!! note "关于用户名和密码"

    Linux 中创建的用户名和密码独立于 Windows 用户账户，
    两者不需要保持一致。

    在 Linux 终端中输入密码时，屏幕上不会显示任何字符，
    包括 `*`，这是正常现象，直接输入密码并按下回车键即可。

    后续执行 `sudo` 命令时，可能会要求输入此处设置的密码。

完成用户创建后，我们就正式进入 Linux 环境了。

接下来，建议先更新 Ubuntu 的软件包索引，
并将已安装的软件包升级至可用的新版本。

``` bash
sudo apt update
sudo apt upgrade -y
```

其中：

- `apt update`：更新软件包索引，获取最新的软件包信息。
- `apt upgrade`：升级当前已经安装的软件包。
- `-y`：自动确认升级过程中需要确认的操作。

!!! info "注意命令的执行环境"

    从这里开始，上述 `apt` 等 Linux 命令需要在 Ubuntu
    终端中执行，而不是在 Windows 的 PowerShell 中执行。

### 验证安装

完成上述操作后，我们需要确认 WSL 和 Ubuntu 是否安装成功。

#### 查看 WSL 版本

在 PowerShell 中执行：

``` powershell
wsl --list --verbose
```

输出结果类似如下：

``` text
  NAME            STATE           VERSION
* Ubuntu-22.04    Running         2
```

其中：

- `NAME`：Linux 发行版名称。
- `STATE`：当前运行状态。
- `VERSION`：该发行版使用的 WSL 版本。
- `*`：表示默认使用的 Linux 发行版。

如果 `VERSION` 为 `2`，则表示当前发行版正在使用 WSL 2。

如果显示为 `1`，可以通过以下命令将其转换为 WSL 2：

``` powershell
wsl --set-version Ubuntu-22.04 2
```

也可以将 WSL 2 设置为后续安装发行版时使用的默认版本：

``` powershell
wsl --set-default-version 2
```

#### 查看 Ubuntu 版本

进入 Ubuntu 终端后，执行：

``` bash
lsb_release -a
```

输出结果类似如下：

``` text
Distributor ID: Ubuntu
Description:    Ubuntu 22.04.5 LTS
Release:        22.04
Codename:       jammy
```

还可以通过以下命令查看 Linux 内核信息：

``` bash
uname -r
```

如果能够正常获取 Ubuntu 的版本信息和 Linux 内核信息，
说明我们的 Linux 环境已经基本搭建完成。

### WSL 常用命令

在日常使用过程中，我们可能需要启动、关闭、更新或管理 WSL。
下面整理了一些常用的命令，方便后续查阅。

| 命令                             | 说明                          |
| :------------------------------- | :---------------------------- |
| `wsl`                            | 启动默认的 Linux 发行版       |
| `wsl -d Ubuntu-22.04`            | 启动指定的 Linux 发行版       |
| `wsl --list --online`            | 查看可安装的 Linux 发行版     |
| `wsl -l -v`                      | 查看已安装的发行版及其状态    |
| `wsl --status`                   | 查看 WSL 状态信息             |
| `wsl --version`                  | 查看 WSL 及相关组件的版本     |
| `wsl --update`                   | 更新 WSL                      |
| `wsl --shutdown`                 | 关闭所有正在运行的 WSL 发行版 |
| `wsl --terminate Ubuntu-22.04`   | 终止指定的 Linux 发行版       |
| `wsl --set-default Ubuntu-22.04` | 设置默认的 Linux 发行版       |
| `wsl --help`                     | 查看 WSL 命令帮助             |

以上命令均可以在 Windows 的 PowerShell 中执行。

如果只是想退出当前的 Linux 终端，可以在 Ubuntu 中执行：

``` bash
exit
```

需要注意的是，退出终端并不意味着 WSL 实例会立即停止运行。

!!! danger "关于卸载 Linux 发行版"

    WSL 提供了 `wsl --unregister` 命令，用于注销指定的 Linux 发行版。

    该操作会永久删除对应发行版中的文件、软件和配置信息，请务必在执行之前备份重要数据。

### 开发目录建议

WSL 允许我们直接访问 Windows 系统中的文件。

例如，Windows 中的 C 盘和 D 盘，
通常会被挂载到 Linux 系统中的以下目录：

``` text
/mnt/c
/mnt/d
```

虽然我们可以直接在这些目录中进行 C++ 开发，
但是考虑到文件访问性能、文件权限以及 Linux 开发工具的兼容性，
笔者更推荐将项目存放在 Linux 自身的文件系统中。

例如，在用户的主目录下创建一个专门用于开发的目录：

``` bash
mkdir -p ~/workspace
cd ~/workspace
```

后续的学习代码和实践项目都可以统一存放在该目录下。

``` text
~/
└── workspace/
    ├── cpp-learning/
    ├── exercises/
    └── projects/
```

如果需要在 Windows 中查看当前 Linux 目录下的文件，
可以在 Ubuntu 终端中执行：

``` bash
explorer.exe .
```

该命令会使用 Windows 文件资源管理器打开当前目录。

至此，我们已经成功在 Windows 中搭建了一个 Linux 环境。
接下来，就可以开始安装 C++ 开发所需要的编译器、
调试器以及其他开发工具了。

### 参考资料

- [Microsoft Learn - 如何使用 WSL 在 Windows 上安装 Linux](https://learn.microsoft.com/zh-cn/windows/wsl/install)
- [Microsoft Learn - 设置 WSL 开发环境](https://learn.microsoft.com/zh-cn/windows/wsl/setup/environment)
- [Microsoft Learn - WSL 的基本命令](https://learn.microsoft.com/zh-cn/windows/wsl/basic-commands)

## G++ 工具链

## 第一个 C++ 程序

## 背后的故事
