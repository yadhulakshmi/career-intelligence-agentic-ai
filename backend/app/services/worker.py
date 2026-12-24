"""One reusable parser per API process. No raw document files are written."""

import asyncio
import json
import multiprocessing

from anyio import to_thread
from fastapi import HTTPException

from app.schemas.resume import Analysis, Document


def child(conn):
    from app.services.documents import extract
    from app.services.nlp import analyze

    while True:
        try:
            data, kind, limits = conn.recv()
        except EOFError:
            return
        try:
            doc = extract(data, kind, limits) if kind else Document.model_validate(data)
            output = analyze(doc).model_dump_json().encode()
        except Exception:
            output = b""
        data = doc = None
        conn.send_bytes(output)
        del output


class Worker:
    def __init__(self):
        self.process = None
        self.lock = asyncio.Lock()
        self.upload_lock = asyncio.Lock()

    def close(self):
        if self.process:
            self.process.terminate()
            self.process.join(2)
            self.conn.close()
            self.process = None

    def run(self, data, kind, limits):
        from types import SimpleNamespace

        if not self.process:
            ctx = multiprocessing.get_context("spawn")
            self.conn, remote = ctx.Pipe()
            self.process = ctx.Process(target=child, args=(remote,), daemon=True)
            self.process.start()
            remote.close()
        try:
            self.conn.send((data, kind, SimpleNamespace(**limits)))
            if not self.conn.poll(limits["process_seconds"]):
                self.close()
                raise HTTPException(504)
            output = self.conn.recv_bytes(3000000)
            if not output:
                raise HTTPException(422)
            return Analysis.model_validate(json.loads(output))
        except (EOFError, OSError, ValueError):
            self.close()
            raise HTTPException(422) from None

    async def parse(self, data, kind, settings):
        if self.lock.locked():
            raise HTTPException(429)
        async with self.lock:
            limits = settings.model_dump(
                include={
                    "image_side",
                    "image_pixels",
                    "document_pages",
                    "text_limit",
                    "process_seconds",
                    "upload_bytes",
                }
            )
            return await to_thread.run_sync(self.run, data, kind, limits)
