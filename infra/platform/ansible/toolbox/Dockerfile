# T12 D01: Molecule and ansible-lint with CI's Python (tools/ci-versions.env PYTHON_VERSION), for a machine that
# does not have it. bin/toolbox builds and runs it; Molecule reaches Docker through the mounted socket.
FROM python:3.13-slim@sha256:8ecf205d1da0963036b80808e1d91b2a92c6eb305ecf9e663b5b4934e33d0f1f
# The Docker driver's create step copies the build context with rsync, and its connection runs the docker CLI
# (the CI runner has both).
RUN apt-get update && apt-get install -y --no-install-recommends rsync docker-cli && rm -rf /var/lib/apt/lists/*
COPY requirements.txt /tmp/requirements.txt
RUN pip install --no-cache-dir -r /tmp/requirements.txt
