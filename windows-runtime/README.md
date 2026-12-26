# Windows x64 离线运行环境

本目录随 Windows x64 离线包一起提供。请保留 13 个分卷文件。下载后完整解压整个项目，双击根目录的 demo.cmd 即可，通常无需打开本目录。

本分支将 [Node.js 24.24.0 官方 Windows x64 ZIP](https://nodejs.org/dist/v24.24.0/node-v24.24.0-win-x64.zip) 按顺序分为 13 个文件，便于上传和校验。顺序拼接可恢复未修改的原始 ZIP，原件包含许可证。首启由 prepare-windows.cmd 在本机合并并核对完整文件，再仅解出 node.exe 和 LICENSE，将许可文件保存为 runtime/LICENSE.txt。没有后台安装、下载或自动更新。每次启动时会核对可执行文件的校验值。

| 文件 | SHA-256 |
| --- | --- |
| node-v24.24.0-win-x64.zip | 97cde0e6f2bfc44422cdb37ea507ca06f257b8bd70852ee532d44684e46561fc |
| node.exe | 48d1892809ac34d21aed7b21b3fbf6d6a4273b34a6637215e02f2d8fcefcb38e |

[官方校验文件](https://nodejs.org/dist/v24.24.0/SHASUMS256.txt) · [主分支和不含运行环境的源码](https://github.com/2657405497-coder/class-master-skill/tree/main)
