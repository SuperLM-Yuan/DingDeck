FROM python:3.12-slim

WORKDIR /app
COPY server/dingdeck_server.py /app/server/dingdeck_server.py
COPY server/study_merge.py /app/server/study_merge.py
COPY web /app/web

ENV DINGDECK_HOST=0.0.0.0
ENV DINGDECK_PORT=18770
ENV DINGDECK_DATA_DIR=/data
ENV DINGDECK_WORD_SCENES_DIR=/data/word_scenes
ENV DINGDECK_PACKS_DIR=/data/packs
ENV DINGDECK_SERVE_WEB=1

EXPOSE 18770
VOLUME ["/data"]

CMD ["python", "-u", "/app/server/dingdeck_server.py"]
