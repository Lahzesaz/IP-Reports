@echo off
cd /d "%~dp0"
setlocal
set "PYTHON=.venv\Scripts\python.exe"
if exist "%PYTHON%" goto launch

echo Preparing the local Python environment...
py -3 -c "import sys; sys.exit(sys.version_info < (3, 11))" >nul 2>nul
if not errorlevel 1 (
  py -3 -m venv --without-pip .venv
  goto launch
)
python -c "import sys; sys.exit(sys.version_info < (3, 11))" >nul 2>nul
if not errorlevel 1 (
  python -m venv --without-pip .venv
  goto launch
)
where uv.exe >nul 2>nul
if not errorlevel 1 uv venv --offline --python ">=3.11" .venv

:launch
"%PYTHON%" -c "import sys; sys.exit(sys.version_info < (3, 11))" >nul 2>nul
if errorlevel 1 (
  echo IP Reports requires Python 3.11 or newer. Check the project .venv.
  pause
  exit /b 1
)
"%PYTHON%" -m desktop.main %*
if errorlevel 1 (
  pause
  exit /b 1
)
