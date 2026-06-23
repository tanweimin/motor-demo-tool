import subprocess
import sys
from pathlib import Path

from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import FileResponse
from fastapi.staticfiles import StaticFiles
from pydantic import BaseModel


def get_base_dir() -> Path:
    if getattr(sys, "frozen", False):
        return Path(sys._MEIPASS)
    return Path(__file__).parent.parent


def get_adb_path() -> str:
    base = get_base_dir()
    adb_exe = base / "adb.exe"
    if adb_exe.exists():
        return str(adb_exe)
    return "adb"


app = FastAPI()

app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

MOTOR_NAMES = [
    "sbrush_motor",
    "sbrush_extr_motor",
    "Steam_heat_module",
    "Steam_pump",
    "lowcost_mop_motor",
    "mop_2nd_arm",
    "roll_brush_motor",
    "roll_brush_lift",
    "fan_motor",
]


class AdbConnectRequest(BaseModel):
    ip: str


class AdbExecuteRequest(BaseModel):
    ip: str
    command: str


@app.get("/api/motors")
def get_motors():
    return {"code": 0, "message": "success", "data": MOTOR_NAMES}


@app.post("/api/adb/connect")
def adb_connect(req: AdbConnectRequest):
    try:
        result = subprocess.run(
            [get_adb_path(), "connect", f"{req.ip}:4567"],
            capture_output=True,
            text=True,
            timeout=30,
        )
        output = result.stdout + result.stderr
        connected = "connected" in result.stdout.lower()
        return {
            "code": 0,
            "message": "success",
            "data": {"output": output.strip(), "connected": connected},
        }
    except subprocess.TimeoutExpired:
        return {
            "code": 1,
            "message": "连接超时",
            "data": {"output": "", "connected": False},
        }
    except Exception as e:
        return {
            "code": 1,
            "message": str(e),
            "data": {"output": "", "connected": False},
        }


@app.post("/api/adb/execute")
def adb_execute(req: AdbExecuteRequest):
    if not req.ip:
        return {"code": 1, "message": "请先连接机器", "data": None}
    try:
        result = subprocess.run(
            [get_adb_path(), "-s", f"{req.ip}:4567", "shell", req.command],
            capture_output=True,
            text=True,
            timeout=30,
        )
        output = result.stdout + result.stderr
        return {
            "code": 0,
            "message": "success",
            "data": {"output": output.strip(), "exit_code": result.returncode},
        }
    except subprocess.TimeoutExpired:
        return {
            "code": 1,
            "message": "命令执行超时",
            "data": {"output": "", "exit_code": -1},
        }
    except Exception as e:
        return {
            "code": 1,
            "message": str(e),
            "data": {"output": "", "exit_code": -1},
        }


_frontend_dist = get_base_dir() / "frontend" / "dist"
if _frontend_dist.exists():
    app.mount("/", StaticFiles(directory=str(_frontend_dist), html=True), name="static")
