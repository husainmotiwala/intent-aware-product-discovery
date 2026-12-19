# V3 headphone preview

Run the two feedback regression files with Node 24:

```sh
node --test private-preview/*.test.cjs
```

For live ranking, create the local synthetic catalog index with `node pilot.cjs index` using your own Gemini API key and the documented Free tier confirmation. Then run `node private-preview/server.cjs` with the same environment. The preview binds to loopback. See [preview setup](private-preview/README.md) and the [evaluation](../V3-EVALUATION.md).

Local QA databases, generated indices, and credentials are excluded.
