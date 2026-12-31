FROM python:3.12-slim
RUN apt-get update && apt-get install -y --no-install-recommends nodejs \
    && rm -rf /var/lib/apt/lists/*
WORKDIR /app
COPY runner.py .
USER 10001:10001
CMD ["python", "-I", "/app/runner.py"]
