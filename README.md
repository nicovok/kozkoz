<div align="center">

# kozkoz

**A drop-in backend for transit apps, maps, and data tools.**

Merges GTFS feeds into a single SQLite database, polls realtime vehicle positions and alerts via GTFS-RT, and serves everything over a fast, read-only HTTP API.
No server setup. No database engine. No runtime dependencies. Just a single binary.

[![Bun](https://img.shields.io/badge/Bun-%E2%89%A51.4-black?logo=bun&logoColor=white)](https://bun.sh)
[![Tests](https://github.com/nicovok/kozkoz/actions/workflows/test.yml/badge.svg)](https://github.com/nicovok/kozkoz/actions/workflows/test.yml)
[![License](https://img.shields.io/badge/license-PolyForm%20NC-blue)](LICENSE)
[![Binary](https://img.shields.io/badge/binary-self--contained-orange)](#build)

<!-- Run `vhs demo.tape` to regenerate -->
<img src="demo.gif" alt="kozkoz demo" width="720">

</div>

## ✨ Features

- 🗂️ **Multi-feed merge:** any number of GTFS static feeds, remote URL or local file
- 🚌 **Realtime:** vehicle positions, trip delays, and service alerts via GTFS-RT protobuf
- 📦 **Single binary:** `bun build --compile`, copy anywhere, no Node.js or Bun needed
- ♻️ **Zero-downtime rebuilds:** each import writes to a new file, then swaps a symlink
- 🔑 **No ID collisions:** namespaced IDs (`bkk:route:14`) across all merged feeds
- 🛡️ **Production-ready:** Bearer token auth, CORS, structured JSON logging, TOML config

## 🐳 Docker

```sh
docker pull ghcr.io/nicovok/kozkoz:latest
```

```sh
docker run -d \
  -p 3000:3000 \
  -v ./kozkoz.toml:/app/kozkoz.toml \
  -v ./data:/app/data \
  ghcr.io/nicovok/kozkoz:latest
```

The `kozkoz.toml` config file must be present before starting the container. The `data/` directory is used for the SQLite database files and will be created automatically.

## 👤 Authors

- [Prouteau Nicolas](https://github.com/prouteaunico)

## 📄 License

[PolyForm Noncommercial 1.0](LICENSE)
