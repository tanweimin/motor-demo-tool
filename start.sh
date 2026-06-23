#!/bin/bash
echo "=== Motor Demo Tool 启动脚本 ==="
echo ""

# 启动后端
echo "[1/2] 启动后端 (FastAPI, port 8000)..."
cd "$(dirname "$0")"
pip3 install -r requirements.txt -q 2>/dev/null
python3 -m uvicorn app.main:app --host 0.0.0.0 --port 8000 &
BACKEND_PID=$!
echo "后端 PID: $BACKEND_PID"

sleep 2

# 启动前端
echo "[2/2] 启动前端 (Umi dev server, port 8001)..."
cd "$(dirname "$0")/frontend"
npm install -q 2>/dev/null
UMI_PORT=8001 npm run dev &
FRONTEND_PID=$!
echo "前端 PID: $FRONTEND_PID"

echo ""
echo "=== 服务启动中 ==="
echo "后端 API:  http://localhost:8000"
echo "前端页面:  http://localhost:8001"
echo ""
echo "按 Ctrl+C 停止所有服务"

trap "kill $BACKEND_PID $FRONTEND_PID 2>/dev/null" EXIT
wait
