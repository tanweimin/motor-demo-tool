# Motor Demo Tool

电机调试工具：通过网页界面编辑电机时间段控制逻辑，并通过 ADB 发送到机器上执行。

## 目录结构

```
motor_demo_tool/
├── app/                  # FastAPI 后端
│   ├── __init__.py
│   └── main.py           # API 入口
├── frontend/             # React + Umi 前端
│   ├── src/
│   │   ├── pages/        # 页面（index.tsx）
│   │   ├── api/          # API 请求层
│   │   └── types/        # 类型定义
│   ├── package.json
│   ├── .umirc.ts
│   └── tsconfig.json
├── requirements.txt      # Python 依赖
├── start.sh              # 一键启动脚本
└── README.md
```

## 使用说明

### 方式 1：一键启动（需要 Python 3 + Node.js 环境）

```bash
bash start.sh
```

打开浏览器访问：http://localhost:8001

### 方式 2：分开启动

**启动后端**
```bash
pip3 install -r requirements.txt
python3 -m uvicorn app.main:app --host 0.0.0.0 --port 8000
```

**启动前端**
```bash
cd frontend
npm install
npm run dev
```

打开浏览器访问：http://localhost:8001（或 Umi 提示的端口）

## 功能

1. **连接机器**：输入机器 IP，点击"连接"，执行 `adb connect {IP}:4567`
2. **编辑时间段**：表格中每行是一个电机，每列是一个时间段，点击单元格可编辑开始时间、结束时间、电压（mV）
3. **添加时间段**：每行末尾点击 "+" 按钮可追加新时间段
4. **生成命令**：点击"生成命令"，根据表格数据生成 `avacmd clb` 命令
5. **执行命令**：点击"执行"，通过 `adb shell` 发送命令到已连接的机器
6. **重置**：恢复到初始状态

## 注意事项

- 电压为 0 的时间段不会包含在生成的命令中（表示停机）
- 需要系统安装 `adb` 工具，并且机器开启 adb 调试端口 4567
