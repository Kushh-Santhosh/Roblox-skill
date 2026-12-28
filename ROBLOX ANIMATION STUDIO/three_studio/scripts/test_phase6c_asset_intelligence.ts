import assert from "node:assert/strict";
import * as fs from "node:fs";
import * as path from "node:path";
import * as os from "node:os";
import * as zlib from "node:zlib";
import { EventEmitter } from "node:events";
import { approveAndCanonicalize, interpretStory, phase6BInterpretationFixture, phase6BStoryInput, planActingAndCamera, planStory, FixtureInterpretationProvider } from "../src/story";
import {
  AmbientCGClient,
  AssetProcessor,
  AssetRegistry,
  BlenderProceduralRunner,
  ExternalAcquisitionManager,
  GenerationRouter,
  LocalTripoSRProvider,
  MESHY_TRUSTED_HOSTS,
  MeshyGenerationProvider,
  POLYHAVEN_TRUSTED_HOSTS,
  PolyHavenClient,
  SecureHttpClient,
  SketchfabAdapter,
  TRUSTED_ACQUISITION_HOSTS,
  Tripo3DGenerationProvider,
  buildGlbQualityReport,
  buildGltfQualityReport,
  buildSceneAssetManifest,
  computeManifestHash,
  evaluateSceneCoverage,
  inspectGlbFile,
  inspectGltfFile,
  isApprovedHost,
  loadManifest,
  normalizeLicenseFromString,
  prepareAssetsForStoryPlan,
  readImageDimensions,
  resolveSceneAssets,
  saveManifest,
  seedV2AssetLibrary,
  sha256File,
  validateExternalLicense,
  verifyManifestDiskIntegrity,
  verifyManifestReproducibility,
  verifyManifestSelfHash,
  type AssetRecord,
  type ControlledTransportFactory,
  type ExternalAssetCandidate,
} from "../src/assets";
import { RuleBasedSceneDirectorProvider, abandonedSchoolDraft, abandonedSchoolStoryInput } from "../src/sceneDirector";

/** Test-only in-memory Node http/https request adapter enforcing full SecureHttpClient validation & lookup pinning. */
function makeControlledTestTransport(
  handler: (
    urlPath: string,
    opts: Record<string, any>,
    pinnedLookups: { single: { address?: string; family?: number }; all: Array<{ address: string; family: number }> },
  ) => { statusCode?: number; statusMessage?: string; headers?: Record<string, string>; body?: Buffer | string; bodyChunks?: Buffer[]; emitPrematureClose?: boolean; throwError?: Error },
  resolveHostFn: (hostname: string) => Promise<readonly string[]> = async () => ["104.21.10.2"],
) {
  const captured: Array<{
    opts: Record<string, any>;
    pinnedSingle: { address?: string; family?: number };
    pinnedAll: Array<{ address: string; family: number }>;
  }> = [];
  const request = (opts: Record<string, any>) => {
    const pinnedSingle: { address?: string; family?: number } = {};
    let pinnedAll: Array<{ address: string; family: number }> = [];
    if (typeof opts.lookup === "function") {
      opts.lookup(opts.hostname, {}, (_err: unknown, address: string, family: number) => {
        pinnedSingle.address = address;
        pinnedSingle.family = family;
      });
      opts.lookup(opts.hostname, { all: true }, (_err: unknown, entries: Array<{ address: string; family: number }>) => {
        pinnedAll = entries;
      });
    }
    captured.push({ opts, pinnedSingle, pinnedAll });

    let reqBody = "";
    const req = new EventEmitter() as EventEmitter & { write: (d: unknown) => void; end: () => void; destroy: () => void };
    req.destroy = () => undefined;
    req.write = (d: unknown) => {
      reqBody += Buffer.isBuffer(d) ? d.toString("utf8") : String(d);
    };
    req.end = () => {
      queueMicrotask(() => {
        const spec = handler(String(opts.path ?? "/"), { ...opts, body: reqBody }, { single: pinnedSingle, all: pinnedAll });
        if (spec.throwError) {
          req.emit("error", spec.throwError);
          return;
        }
        const statusCode = spec.statusCode ?? 200;
        const res = new EventEmitter() as EventEmitter & {
          statusCode: number;
          statusMessage: string;
          headers: Record<string, string>;
          complete: boolean;
          destroy: () => void;
        };
        res.statusCode = statusCode;
        res.statusMessage = spec.statusMessage ?? (statusCode >= 200 && statusCode < 300 ? "OK" : "Error");
        res.headers = spec.headers ?? {};
        res.complete = !spec.emitPrematureClose;
        res.destroy = () => undefined;
        req.emit("response", res);
        if (statusCode < 300 || statusCode >= 400) {
          queueMicrotask(() => {
            const chunks = spec.bodyChunks ?? (spec.body !== undefined ? [Buffer.isBuffer(spec.body) ? spec.body : Buffer.from(spec.body, "utf8")] : []);
            for (const c of chunks) res.emit("data", c);
            if (spec.emitPrematureClose) {
              res.emit("close");
            } else {
              res.emit("end");
              res.emit("close");
            }
          });
        }
      });
    };
    return req;
  };
  const transport: ControlledTransportFactory = {
    resolveHostFn,
    httpModule: { request: request as any },
    httpsModule: { request: request as any },
  };
  return { captured, transport };
}

function makeMinimalValidGlb(outPath: string, name = "MinimalBox"): void {
  // Valid GLB v2 minimal binary buffer (unit triangle) for unit testing corrupt vs valid files
  const gltf = {
    asset: { version: "2.0" },
    scene: 0,
    scenes: [{ nodes: [0] }],
    nodes: [{ name, mesh: 0 }],
    meshes: [{ name, primitives: [{ attributes: { POSITION: 0, NORMAL: 1, TEXCOORD_0: 2 }, indices: 3 }] }],
    buffers: [{ byteLength: 96 + 6 }],
    bufferViews: [
      { buffer: 0, byteOffset: 0, byteLength: 36 },
      { buffer: 0, byteOffset: 36, byteLength: 36 },
      { buffer: 0, byteOffset: 72, byteLength: 24 },
      { buffer: 0, byteOffset: 96, byteLength: 6 },
    ],
    accessors: [
      { bufferView: 0, componentType: 5126, count: 3, type: "VEC3", min: [-0.5, 0, -0.5], max: [0.5, 1, 0.5] },
      { bufferView: 1, componentType: 5126, count: 3, type: "VEC3" },
      { bufferView: 2, componentType: 5126, count: 3, type: "VEC2" },
      { bufferView: 3, componentType: 5123, count: 3, type: "SCALAR" },
    ],
    materials: [{ name: "TestPBR", pbrMetallicRoughness: { baseColorFactor: [0.7, 0.7, 0.7, 1], roughnessFactor: 0.6 } }],
  };
  const bin = Buffer.alloc(104); // padded to 4-byte multiple
  // positions
  [0, 0, 0, 0.5, 1, 0, -0.5, 0, 0.5].forEach((v, i) => bin.writeFloatLE(v, i * 4));
  // normals
  [0, 1, 0, 0, 1, 0, 0, 1, 0].forEach((v, i) => bin.writeFloatLE(v, 36 + i * 4));
  // uvs
  [0, 0, 1, 0, 0, 1].forEach((v, i) => bin.writeFloatLE(v, 72 + i * 4));
  // indices
  [0, 1, 2].forEach((v, i) => bin.writeUInt16LE(v, 96 + i * 2));

  let jsonStr = JSON.stringify(gltf);
  while (Buffer.byteLength(jsonStr, "utf8") % 4 !== 0) jsonStr += " ";
  const jsonBuf = Buffer.from(jsonStr, "utf8");
  const totalLen = 12 + 8 + jsonBuf.length + 8 + bin.length;
  const out = Buffer.alloc(totalLen);
  out.write("glTF", 0, "ascii");
  out.writeUInt32LE(2, 4);
  out.writeUInt32LE(totalLen, 8);
  out.writeUInt32LE(jsonBuf.length, 12);
  out.writeUInt32LE(0x4e4f534a, 16);
  jsonBuf.copy(out, 20);
  const binOff = 20 + jsonBuf.length;
  out.writeUInt32LE(bin.length, binOff);
  out.writeUInt32LE(0x004e4942, binOff + 4);
  bin.copy(out, binOff + 8);
  fs.mkdirSync(path.dirname(outPath), { recursive: true });
  fs.writeFileSync(outPath, out);
}

async function main() {
  const rootDir = process.cwd();
  const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), "storoblox_p6c_test_"));

  try {
    // 1. Registry creation, persistence, search, validation, duplicate detection
    const regPath = path.join(tmpDir, "registry.json");
    const registry = new AssetRegistry(regPath);
    const glbA = path.join(tmpDir, "prop_a.glb");
    makeMinimalValidGlb(glbA, "DeskPropA");
    const hashA = sha256File(glbA);

    const recA: AssetRecord = {
      id: "prop_desk_a",
      name: "Wooden Study Desk",
      category: "furniture",
      tags: ["desk", "wood", "clean"],
      description: "Clean wooden desk.",
      filePath: glbA,
      format: "glb",
      source: "local_custom",
      license: normalizeLicenseFromString("CC0"),
      polyCount: 120,
      textureInfo: { count: 1, maxWidth: 1024, maxHeight: 1024, hasBaseColor: true, hasNormalMap: true, hasRoughnessMap: true, formats: ["jpg"], missingReferences: [] },
      scale: [1, 1, 1],
      origin: "bottom_center",
      materials: { count: 1, names: ["Wood"], pbrCount: 1, emissiveCount: 0 },
      rigCompatibility: { compatible: true, kind: "static", matchedJoints: [], missingJoints: [] },
      contentHash: hashA,
      version: "1.0.0",
      validationStatus: "validated",
      styleTags: ["cinematic_roblox"],
    };

    assert.equal(registry.register(recA).ok, true);
    assert.equal(registry.register(recA).ok, false, "duplicate ID rejected");
    assert.equal(registry.register({ ...recA, id: "prop_desk_b" }).duplicateOfId, "prop_desk_a", "duplicate contentHash detected");
    assert.equal(registry.register({ ...recA, id: "", scale: [0, 1, 1] }).ok, false, "invalid metadata rejected");
    registry.save();
    const reloaded = new AssetRegistry(regPath);
    assert.equal(reloaded.size, 1);
    assert.equal(reloaded.search({ text: "desk", category: "furniture" })[0]?.id, "prop_desk_a");

    // 2. Seed real V2 library assets and verify R15 + GLB inspection
    const v2Registry = new AssetRegistry(null);
    const seeded = seedV2AssetLibrary(v2Registry, path.resolve(rootDir, "public"));
    assert.ok(seeded.added > 50, `expected >50 V2 assets seeded, got ${seeded.added}`);
    const miloRec = v2Registry.search({ text: "milo", category: "character", requireRigKind: "r15" })[0];
    assert.ok(miloRec, "Milo character seeded with R15 compatibility");
    assert.ok(miloRec.polyCount > 50_000, "real GLB polygon count measured accurately");

    // 3. Resolver ranking, missing asset handling, and refusal to blindly substitute unsuitable domestic furniture
    const schoolInterp = await interpretStory(abandonedSchoolStoryInput, new FixtureInterpretationProvider(abandonedSchoolDraft));
    const schoolCanon = approveAndCanonicalize(abandonedSchoolStoryInput, schoolInterp.draft!, { approved: true, approvedBy: "test", revision: "1" });
    const schoolPlan = planActingAndCamera(planStory(schoolCanon.story!).plan!).plan!;
    const briefs = await Promise.all(schoolPlan.scenes.map((s) => new RuleBasedSceneDirectorProvider().buildSceneBrief(s, schoolPlan, schoolCanon.story!)));
    assert.equal(briefs[0].environmentType, "abandoned_school_classroom");
    assert.equal(briefs[0].lightingAndAtmosphere.timeOfDay, "midnight");

    // Add a clean sofa with matching word "broken_name_trap" to verify resolver doesn't match by naive string trick without category/condition match
    v2Registry.register({
      ...recA,
      id: "clean_modern_desk_fixture",
      name: "Clean Modern Office Desk",
      tags: ["desk", "modern", "clean"],
      source: "v2_library",
      contentHash: "clean_desk_dummy_hash",
    });
    const preResolution = resolveSceneAssets(briefs[0], v2Registry);
    const deskItem = preResolution.items.find((i) => i.need.id.includes("furn_desks"));
    assert.equal(deskItem?.status, "fallback_required", "clean modern desk rejected for abandoned broken classroom desk need");
    assert.equal(deskItem?.fallbackPlan?.strategy, "procedural_blender");

    // 4. License validation & external acquisition failure/security tests
    const ncLicense = normalizeLicenseFromString("CC-BY-NC", "Author");
    assert.equal(validateExternalLicense(ncLicense).valid, false, "non-commercial license rejected under commercial policy");
    assert.equal(validateExternalLicense(normalizeLicenseFromString("CC0")).valid, true);

    const { transport: acqTestTransport } = makeControlledTestTransport((urlPath) => {
      if (urlPath.includes("http_500")) return { statusCode: 500, statusMessage: "Server Error", body: "err" };
      if (urlPath.includes("html_spoof")) return { statusCode: 200, body: "<html><body>Not a GLB</body></html>" };
      if (urlPath.includes("truncated")) return { statusCode: 200, headers: { "content-length": "500" }, body: Buffer.from([1, 2, 3]) };
      if (urlPath.includes("too_big")) return { statusCode: 200, headers: { "content-length": String(200 * 1024 * 1024) }, body: Buffer.alloc(128) };
      if (urlPath.includes("valid_prop.glb")) return { statusCode: 200, body: fs.readFileSync(glbA) };
      return { statusCode: 404, body: "not found" };
    });
    const acq = new ExternalAcquisitionManager({ rootDir: tmpDir, transport: acqTestTransport });
    const acqReg = new AssetRegistry(null);
    const baseExt: ExternalAssetCandidate = {
      externalId: "ext_test", source: "polyhaven", name: "Test", description: "Test", category: "prop", format: "glb",
      tags: ["prop"], sourceUrl: "https://polyhaven.com/a/test", license: normalizeLicenseFromString("CC0"),
    };

    assert.equal((await acq.acquire({ ...baseExt, externalId: "nc_rej", downloadUrl: "https://dl.polyhaven.org/valid_prop.glb", license: ncLicense }, acqReg)).ok, false, "NC candidate rejected");
    assert.equal((await acq.acquire({ ...baseExt, externalId: "cred_req", requiresCredentials: true, downloadUrl: "https://dl.polyhaven.org/valid_prop.glb" }, acqReg)).diagnostics[0].code, "acquisition.credentials_required");
    assert.equal((await acq.acquire({ ...baseExt, externalId: "bad_ext", downloadUrl: "https://dl.polyhaven.org/malware.exe" }, acqReg)).diagnostics[0].code, "acquisition.blocked_extension");
    assert.equal((await acq.acquire({ ...baseExt, externalId: "bad_http", downloadUrl: "https://dl.polyhaven.org/http_500.glb" }, acqReg)).diagnostics[0].code, "acquisition.download_failed");
    assert.equal((await acq.acquire({ ...baseExt, externalId: "html_spoof", downloadUrl: "https://dl.polyhaven.org/html_spoof.glb" }, acqReg)).diagnostics[0].code, "acquisition.invalid_file");
    assert.equal((await acq.acquire({ ...baseExt, externalId: "trunc", downloadUrl: "https://dl.polyhaven.org/truncated.glb" }, acqReg)).diagnostics[0].code, "acquisition.download_failed");
    assert.equal((await acq.acquire({ ...baseExt, externalId: "too_big", downloadUrl: "https://dl.polyhaven.org/too_big.glb" }, acqReg)).diagnostics[0].code, "acquisition.download_failed");

    const okDl = await acq.acquire({ ...baseExt, externalId: "valid_dl", downloadUrl: "https://dl.polyhaven.org/valid_prop.glb" }, acqReg);
    assert.equal(okDl.ok, true, JSON.stringify(okDl.diagnostics));
    assert.equal(okDl.fromCache, false);
    const cachedDl = await acq.acquire({ ...baseExt, externalId: "valid_dl", downloadUrl: "https://dl.polyhaven.org/valid_prop.glb" }, acqReg);
    assert.equal(cachedDl.ok, true);
    assert.equal(cachedDl.fromCache, true, "repeat download reuses cache");
    const dupHashDl = await acq.acquire({ ...baseExt, externalId: "valid_dl_clone", downloadUrl: "https://dl.polyhaven.org/valid_prop.glb" }, acqReg);
    assert.equal(dupHashDl.ok, true);
    assert.equal(dupHashDl.fromCache, true, "different ID with identical content hash deduplicated");

    // 5. External search client adapter tests (routed through SecureHttpClient + host allowlists)
    const phMock = makeControlledTestTransport((urlPath) => {
      if (urlPath.includes("/assets?")) return { statusCode: 200, body: JSON.stringify({ wooden_desk: { name: "Wooden Desk", categories: ["furniture"], tags: ["desk", "wood"] } }) };
      return { statusCode: 200, body: JSON.stringify({ gltf: { "1k": { gltf: { url: "https://dl.polyhaven.org/desk.gltf", include: {} } } } }) };
    });
    const phClient = new PolyHavenClient({ transport: phMock.transport });
    assert.equal((await phClient.search({ keywords: ["desk"], category: "furniture" })).length, 1);

    const acgMock = makeControlledTestTransport(() => ({
      statusCode: 200,
      body: JSON.stringify({ foundAssets: [{ assetId: "Wood051", tags: ["wood"], downloadFolders: { default: { downloadFiletypeCategories: { zip: {} } } }, previewImage: { "256-PNG": "https://cdn.ambientcg.com/Wood051.png" } }] }),
    }));
    const acgClient = new AmbientCGClient({ transport: acgMock.transport });
    assert.equal((await acgClient.search({ keywords: ["wood"], category: "texture" })).length, 1);

    const sfMock = makeControlledTestTransport(() => ({
      statusCode: 200,
      body: JSON.stringify({ results: [{ uid: "u1", name: "Locker", license: { slug: "by" }, user: { displayName: "Artist" }, tags: [] }] }),
    }));
    const sfNoAuth = new SketchfabAdapter({ apiToken: "", transport: sfMock.transport });
    const sfRes = await sfNoAuth.search({ keywords: ["locker"], requireCommercialUse: true });
    assert.equal(sfRes[0].requiresCredentials, true, "Sketchfab stays search-only / gated");
    assert.equal(sfRes[0].downloadUrl, undefined, "Sketchfab search does not expose direct download URLs");

    // 6. Generation provider error, unavailable, and retry tests
    let meshyCalls = 0;
    const meshyNoKey = new MeshyGenerationProvider({ apiKey: "" });
    assert.equal(await meshyNoKey.isAvailable(), false);
    const tripoNoKey = new Tripo3DGenerationProvider({ apiKey: "" });
    const localDownMock = makeControlledTestTransport(() => ({ throwError: new Error("ECONNREFUSED") }), async () => ["127.0.0.1"]);
    const localDown = new LocalTripoSRProvider({ endpoint: "http://127.0.0.1:9999", transport: localDownMock.transport });
    assert.equal(await localDown.isAvailable(), false);
    const genRouter = new GenerationRouter([meshyNoKey, tripoNoKey, localDown]);
    const genFail = await genRouter.generateWithFallback(
      { requestId: "r1", needId: "n1", name: "Notebook", prompt: "old notebook", category: "prop", targetFormat: "glb", pbrTextures: true, style: "cinematic_roblox" },
      ["local_triposr", "meshy", "tripo3d"],
      tmpDir,
    );
    assert.equal(genFail.ok, false);
    assert.equal(genFail.status, "unavailable");

    const meshyRetryMock = makeControlledTestTransport(() => {
      meshyCalls++;
      return { statusCode: 500, body: "server err" };
    });
    const meshyRetry = new MeshyGenerationProvider({
      apiKey: "fake_test_key_in_memory",
      transport: meshyRetryMock.transport,
    });
    const retryRes = await meshyRetry.generate(
      { requestId: "r2", needId: "n2", name: "Desk", prompt: "desk", category: "furniture", targetFormat: "glb", pbrTextures: true, style: "cinematic_roblox" },
      tmpDir,
      { maxRetries: 2 },
    );
    assert.equal(retryRes.status, "failed");
    assert.equal(meshyCalls, 3, "transient 500 retried cleanly without faking success");

    // 7. GLB validation & corrupt/broken file failures + AssetProcessor non-destructive preservation
    const corruptGlb = path.join(tmpDir, "corrupt.glb");
    fs.writeFileSync(corruptGlb, Buffer.from("NOT_A_GLB_HEADER"));
    assert.equal(inspectGlbFile(corruptGlb, "corrupt").valid, false);
    const overBudget = buildGlbQualityReport(glbA, "over_budget", "prop", normalizeLicenseFromString("CC0"), { maxTrianglesHard: 0, maxFileSizeBytes: 10 });
    assert.equal(overBudget.report.status, "rejected");

    const processor = new AssetProcessor({ rootDir: tmpDir, processedRoot: path.join(tmpDir, "processed") });
    const procRes = processor.processRecord(recA, registry, { targetVersion: "1.1.0", preserveOriginal: true });
    assert.equal(procRes.ok, true);
    assert.equal(procRes.record?.originalFilePath, glbA, "original file path preserved");
    assert.ok(procRes.processedFilePath && procRes.processedFilePath.includes("processed"), "processed asset saved in separate versioned path");
    assert.equal(processor.processRecord(recA, registry, { targetVersion: "1.1.0", preserveOriginal: true }).reusedProcessedCache, true);
    assert.equal(processor.processRecord({ ...recA, filePath: path.join(tmpDir, "missing.glb"), originalFilePath: undefined }).ok, false);

    // 8. Real Blender procedural asset generation + Cycles preview rendering
    const blender = new BlenderProceduralRunner({
      rootDir,
      outputDir: path.join(tmpDir, "proc_glb"),
      previewDir: path.join(tmpDir, "proc_prev"),
    });
    assert.equal(blender.available, true, "Blender binary required for Phase 6C procedural test");
    const procDesk = await blender.buildAsset({
      id: "test_abandoned_desk",
      recipe: "abandoned_school_desk",
      category: "furniture",
      name: "Abandoned School Desk",
      description: "Test procedural desk",
      tags: ["desk", "abandoned", "school"],
      abandoned: true,
      seed: 7,
      renderPreview: true,
      previewSize: 256,
    });
    assert.equal(procDesk.ok, true, JSON.stringify(procDesk.diagnostics));
    assert.ok(procDesk.outputGlbPath && fs.existsSync(procDesk.outputGlbPath));
    assert.ok(procDesk.previewPngPath && fs.existsSync(procDesk.previewPngPath));
    assert.ok(procDesk.record && procDesk.record.polyCount > 100 && procDesk.record.qualityReport?.hasUvs && procDesk.record.qualityReport?.hasNormals);

    // 9. End-to-end integration with Phase 6B stories + manifest reproducibility & coverage checks
    const clubInterp = await interpretStory(phase6BStoryInput, new FixtureInterpretationProvider(phase6BInterpretationFixture));
    const clubCanon = approveAndCanonicalize(phase6BStoryInput, clubInterp.draft!, { approved: true, approvedBy: "test", revision: "1" });
    const clubPlan = planActingAndCamera(planStory(clubCanon.story!).plan!).plan!;

    const runReg1 = new AssetRegistry(null);
    seedV2AssetLibrary(runReg1, path.resolve(rootDir, "public"));
    const prepared1 = await prepareAssetsForStoryPlan(schoolPlan, schoolCanon.story, {
      rootDir,
      registry: runReg1,
      enableProceduralBlender: true,
      enableExternalAcquisition: false,
      blenderRunner: new BlenderProceduralRunner({
        rootDir,
        outputDir: path.join(tmpDir, "e2e_proc"),
        previewDir: path.join(tmpDir, "e2e_prev"),
      }),
      processor: new AssetProcessor({ rootDir, processedRoot: path.join(tmpDir, "e2e_processed") }),
      manifestDir: path.join(tmpDir, "manifests"),
      renderPreviews: true,
    });
    assert.equal(prepared1.length, 1);
    assert.equal(prepared1[0].manifest.coveragePassed, true, JSON.stringify(prepared1[0].manifest.coverageDiagnostics));
    assert.equal(prepared1[0].manifest.unresolvedCount, 0);

    // Deterministic second manifest build against populated registry matches bit-for-bit
    const rerunResolution = resolveSceneAssets(prepared1[0].brief, runReg1);
    const rebuiltManifest = buildSceneAssetManifest(prepared1[0].brief, rerunResolution, {
      generationMeta: Object.fromEntries(
        prepared1[0].manifest.entries.filter((e) => e.generationSettings).map((e) => [e.needId, e.generationSettings]),
      ),
    });
    assert.equal(verifyManifestReproducibility(prepared1[0].manifest, rebuiltManifest), true, "asset manifest is deterministic and reproducible");
    const manifestLoaded = loadManifest(prepared1[0].manifestPath!);
    assert.equal(verifyManifestReproducibility(prepared1[0].manifest, manifestLoaded), true);

    // Verify coverage gate catches missing hero/environment
    const brokenManifest = { ...prepared1[0].manifest, entries: prepared1[0].manifest.entries.filter((e) => e.category !== "environment") };
    assert.equal(evaluateSceneCoverage(prepared1[0].brief, brokenManifest.entries).passed, false);

    // Also verify Phase 6B clubhouse_journal integration resolves V2 bench/milo/amy/ben cleanly
    const clubReg = new AssetRegistry(null);
    seedV2AssetLibrary(clubReg, path.resolve(rootDir, "public"));
    const clubPrepared = await prepareAssetsForStoryPlan(clubPlan, clubCanon.story, {
      rootDir,
      registry: clubReg,
      enableProceduralBlender: true,
      enableExternalAcquisition: false,
      blenderRunner: new BlenderProceduralRunner({
        rootDir,
        outputDir: path.join(tmpDir, "club_proc"),
        previewDir: path.join(tmpDir, "club_prev"),
      }),
      processor: new AssetProcessor({ rootDir, processedRoot: path.join(tmpDir, "club_processed") }),
      renderPreviews: false,
    });
    assert.equal(clubPrepared.length, 2);
    assert.ok(clubPrepared.every((s) => s.manifest.coveragePassed), "Phase 6B clubhouse_journal passes asset coverage");

    // Suppress unused helper lint
    void saveManifest;

    // =========================================================================
    // PHASE 6C HARDENING REGRESSION SUITE (Steps 2 - 8)
    // =========================================================================

    // H1 (Step 6): Registry overwrite purges stale contentHash & concurrent saves leave no tmp/lock artifacts
    const hRegPath = path.join(tmpDir, "hardening_reg.json");
    const hReg = new AssetRegistry(hRegPath);
    assert.equal(hReg.register({ ...recA, id: "hash_purge_asset", contentHash: "hash_v1" }).ok, true);
    assert.equal(hReg.findByHash("hash_v1")?.id, "hash_purge_asset");
    assert.equal(hReg.register({ ...recA, id: "hash_purge_asset", contentHash: "hash_v2" }, { overwrite: true }).ok, true);
    assert.equal(hReg.findByHash("hash_v1"), undefined, "stale contentHash purged on overwrite");
    assert.equal(hReg.findByHash("hash_v2")?.id, "hash_purge_asset");
    await Promise.all(Array.from({ length: 6 }, () => Promise.resolve().then(() => hReg.save())));
    const leftoverFiles = fs.readdirSync(tmpDir).filter((f) => f.startsWith("hardening_reg.json.") && (f.endsWith(".tmp") || f.endsWith(".lock")));
    assert.equal(leftoverFiles.length, 0, "atomic save leaves zero .tmp/.lock files behind");

    // H2 (Step 2 & 8): GLTF dependency validation, preserve_tree, Blender convert_to_glb, traversal/missing failure, WebP & KTX2/Draco
    function makeValidPngBuffer(w: number, h: number): Buffer {
      const crcTable = new Uint32Array(256);
      for (let n = 0; n < 256; n++) {
        let c = n;
        for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
        crcTable[n] = c >>> 0;
      }
      const crc32 = (b: Buffer) => {
        let c = 0xffffffff;
        for (let i = 0; i < b.length; i++) c = crcTable[(c ^ b[i]) & 0xff] ^ (c >>> 8);
        return (c ^ 0xffffffff) >>> 0;
      };
      const chunk = (type: string, data: Buffer) => {
        const len = Buffer.alloc(4);
        len.writeUInt32BE(data.length, 0);
        const typeBuf = Buffer.from(type, "ascii");
        const crcBuf = Buffer.alloc(4);
        crcBuf.writeUInt32BE(crc32(Buffer.concat([typeBuf, data])), 0);
        return Buffer.concat([len, typeBuf, data, crcBuf]);
      };
      const ihdr = Buffer.alloc(13);
      ihdr.writeUInt32BE(w, 0);
      ihdr.writeUInt32BE(h, 4);
      ihdr[8] = 8; // bit depth
      ihdr[9] = 2; // RGB
      const rawRows = Buffer.alloc(h * (1 + w * 3), 180);
      for (let y = 0; y < h; y++) rawRows[y * (1 + w * 3)] = 0;
      const idat = zlib.deflateSync(rawRows);
      return Buffer.concat([
        Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]),
        chunk("IHDR", ihdr),
        chunk("IDAT", idat),
        chunk("IEND", Buffer.alloc(0)),
      ]);
    }
    const minimalPng = makeValidPngBuffer(4, 4);
    // Valid RIFF WEBP VP8X header (64x32)
    const minimalWebp = Buffer.alloc(30);
    minimalWebp.write("RIFF", 0, "ascii");
    minimalWebp.writeUInt32LE(22, 4);
    minimalWebp.write("WEBP", 8, "ascii");
    minimalWebp.write("VP8X", 12, "ascii");
    minimalWebp[24] = 63; // width - 1 = 63 -> 64
    minimalWebp[27] = 31; // height - 1 = 31 -> 32
    const webpDims = readImageDimensions(minimalWebp);
    assert.deepEqual(webpDims, { width: 64, height: 32, format: "webp" }, "WebP VP8X dimensions parsed");

    const gltfDir = path.join(tmpDir, "gltf_fixture");
    fs.mkdirSync(path.join(gltfDir, "tex"), { recursive: true });
    fs.writeFileSync(path.join(gltfDir, "tex/albedo.png"), minimalPng);
    fs.writeFileSync(path.join(gltfDir, "tex/rough.png"), minimalPng);
    const gltfBin = Buffer.alloc(104);
    [0, 0, 0, 0.5, 1, 0, -0.5, 0, 0.5].forEach((v, i) => gltfBin.writeFloatLE(v, i * 4));
    [0, 1, 0, 0, 1, 0, 0, 1, 0].forEach((v, i) => gltfBin.writeFloatLE(v, 36 + i * 4));
    [0, 0, 1, 0, 0, 1].forEach((v, i) => gltfBin.writeFloatLE(v, 72 + i * 4));
    [0, 1, 2].forEach((v, i) => gltfBin.writeUInt16LE(v, 96 + i * 2));
    fs.writeFileSync(path.join(gltfDir, "mesh.bin"), gltfBin);
    const validGltfDoc = {
      asset: { version: "2.0" },
      scene: 0,
      scenes: [{ nodes: [0] }],
      nodes: [{ name: "GltfProp", mesh: 0 }],
      meshes: [{ name: "GltfProp", primitives: [{ attributes: { POSITION: 0, NORMAL: 1, TEXCOORD_0: 2 }, indices: 3, material: 0 }] }],
      buffers: [{ uri: "mesh.bin", byteLength: 102 }],
      bufferViews: [
        { buffer: 0, byteOffset: 0, byteLength: 36 },
        { buffer: 0, byteOffset: 36, byteLength: 36 },
        { buffer: 0, byteOffset: 72, byteLength: 24 },
        { buffer: 0, byteOffset: 96, byteLength: 6 },
      ],
      accessors: [
        { bufferView: 0, componentType: 5126, count: 3, type: "VEC3", min: [-0.5, 0, -0.5], max: [0.5, 1, 0.5] },
        { bufferView: 1, componentType: 5126, count: 3, type: "VEC3" },
        { bufferView: 2, componentType: 5126, count: 3, type: "VEC2" },
        { bufferView: 3, componentType: 5123, count: 3, type: "SCALAR" },
      ],
      images: [{ uri: "tex/albedo.png" }, { uri: "tex/rough.png" }],
      textures: [{ source: 0 }, { source: 1 }],
      materials: [{
        name: "ExtMat",
        pbrMetallicRoughness: { baseColorTexture: { index: 0 }, metallicRoughnessTexture: { index: 1 } },
      }],
    };
    const gltfPath = path.join(gltfDir, "scene.gltf");
    fs.writeFileSync(gltfPath, JSON.stringify(validGltfDoc, null, 2));

    const gltfInsp = inspectGltfFile(gltfPath, "gltf_prop");
    assert.equal(gltfInsp.valid, true, JSON.stringify(gltfInsp.diagnostics));
    assert.equal(gltfInsp.polyCount, 1);
    assert.equal(gltfInsp.textureInfo.count, 2);
    assert.deepEqual([...(gltfInsp.dependencies ?? [])].sort(), ["mesh.bin", "tex/albedo.png", "tex/rough.png"]);

    const gltfRec: AssetRecord = {
      ...recA,
      id: "ext_gltf_prop",
      format: "gltf",
      filePath: gltfPath,
      originalFilePath: gltfPath,
      contentHash: gltfInsp.contentHash,
    };
    // Preserve dependency directory mode
    const procPreserved = processor.processRecord(gltfRec, hReg, { targetVersion: "1.0.0", gltfMode: "preserve_tree", preserveOriginal: true });
    assert.equal(procPreserved.ok, true, JSON.stringify(procPreserved.diagnostics));
    assert.equal(procPreserved.record?.format, "gltf");
    assert.ok(fs.existsSync(path.join(path.dirname(procPreserved.processedFilePath!), "tex/albedo.png")), "companion PNG copied into processed tree");

    // Convert validated glTF dependency tree into self-contained GLB via Blender
    const procRooted = new AssetProcessor({ rootDir, processedRoot: path.join(tmpDir, "proc_gltf_glb") });
    const procConverted = procRooted.processRecord(gltfRec, hReg, { targetVersion: "2.0.0", gltfMode: "convert_to_glb", preserveOriginal: true });
    assert.equal(procConverted.ok, true, JSON.stringify(procConverted.diagnostics));
    assert.equal(procConverted.record?.format, "glb");
    assert.ok(procConverted.processedFilePath?.endsWith(".glb") && inspectGlbFile(procConverted.processedFilePath).valid, "converted GLB is valid and self-contained");

    // Path traversal & missing dependency rejection
    const travPath = path.join(gltfDir, "traversal.gltf");
    fs.writeFileSync(travPath, JSON.stringify({ ...validGltfDoc, buffers: [{ uri: "../../etc/passwd", byteLength: 10 }] }));
    assert.equal(inspectGltfFile(travPath, "trav").valid, false, "path traversal in glTF rejected");
    assert.equal(processor.processRecord({ ...gltfRec, id: "trav_asset", filePath: travPath, originalFilePath: travPath }).ok, false);

    const missTexPath = path.join(gltfDir, "missing_tex.gltf");
    fs.writeFileSync(missTexPath, JSON.stringify({ ...validGltfDoc, images: [{ uri: "tex/does_not_exist.png" }] }));
    assert.equal(buildGltfQualityReport(missTexPath, "miss_tex", "prop", recA.license).inspection.valid, false, "missing texture URI fails glTF check");

    // H3 (Step 3 & 8): AI generation registration, async polling, and repeat-run cache reuse
    let localGenCalls = 0;
    const localMock = makeControlledTestTransport(
      (urlPath) => {
        if (urlPath.endsWith("/health")) return { statusCode: 200, body: "ok" };
        localGenCalls++;
        return { statusCode: 200, body: fs.readFileSync(glbA) };
      },
      async () => ["127.0.0.1"],
    );
    const mockLocalServer = new LocalTripoSRProvider({
      endpoint: "http://127.0.0.1:7865",
      transport: localMock.transport,
    });
    let meshyPolls = 0;
    const meshyAsyncMock = makeControlledTestTransport((urlPath, opts) => {
      if (opts.method === "POST") return { statusCode: 200, body: JSON.stringify({ result: "task_123" }) };
      if (urlPath.includes("/task_123")) {
        meshyPolls++;
        return { statusCode: 200, body: JSON.stringify(meshyPolls < 2 ? { status: "IN_PROGRESS" } : { status: "SUCCEEDED", model_urls: { glb: "https://assets.meshy.ai/out.glb" } }) };
      }
      return { statusCode: 200, body: fs.readFileSync(glbA) };
    });
    const meshyAsync = new MeshyGenerationProvider({
      apiKey: "mem_test_key",
      transport: meshyAsyncMock.transport,
    });
    const meshyPolled = await meshyAsync.generate(
      { requestId: "mp1", needId: "mp1", name: "Statuette", prompt: "statuette", category: "prop", targetFormat: "glb", pbrTextures: true, style: "cinematic_roblox" },
      path.join(tmpDir, "meshy_poll"),
      { pollAttempts: 4, pollIntervalMs: 1 },
    );
    assert.equal(meshyPolled.ok, true, JSON.stringify(meshyPolled.diagnostics));
    assert.equal(meshyPolls, 2, "Meshy async task polling waits until SUCCEEDED");

    const aiCustomReg = new AssetRegistry(null);
    seedV2AssetLibrary(aiCustomReg, path.resolve(rootDir, "public"));
    const aiDirProvider = {
      id: "test-ai-need-director",
      version: "1.0.0",
      mode: "deterministic_rule" as const,
      async buildSceneBrief() {
        return {
          ...prepared1[0].brief,
          requirements: [
            ...prepared1[0].brief.requirements,
            {
              id: `${prepared1[0].sceneId}_prop_trophy`,
              name: "Vintage Tarnished Brass Trophy",
              category: "prop" as const,
              priority: "supporting" as const,
              cameraUsage: "medium" as const,
              quantity: 1,
              keywords: ["trophy", "brass", "tarnished"],
              conditionTags: ["abandoned", "tarnished"],
              visualStyle: "cinematic_roblox" as const,
              detailedDescription: "Tarnished vintage brass school trophy cup.",
              materialCues: ["aged brass"],
              requireRig: "static" as const,
              requireCommercialLicense: true,
              preferredSources: ["ai_generated"] as const,
              generationPrompt: "Tarnished vintage brass trophy cup",
              sourceEventIds: ["ai_test"],
            },
          ],
        };
      },
    };
    const aiPrepared1 = await prepareAssetsForStoryPlan(schoolPlan, schoolCanon.story, {
      rootDir,
      registry: aiCustomReg,
      directorProvider: aiDirProvider,
      enableProceduralBlender: true,
      generationRouter: new GenerationRouter([mockLocalServer]),
      generatedDir: path.join(tmpDir, "ai_generated"),
      blenderRunner: new BlenderProceduralRunner({ rootDir, outputDir: path.join(tmpDir, "ai_proc"), previewDir: path.join(tmpDir, "ai_prev") }),
      processor: new AssetProcessor({ rootDir, processedRoot: path.join(tmpDir, "ai_processed") }),
      renderPreviews: false,
    });
    assert.equal(localGenCalls, 1, "AI generation called once for trophy need");
    const trophyEntry = aiPrepared1[0].manifest.entries.find((e) => e.needId.includes("prop_trophy"));
    assert.ok(trophyEntry?.selectedAssetId?.startsWith("ai_local_triposr_"), "AI generated asset registered & placed into manifest");
    assert.ok(trophyEntry?.selectedAssetId && aiCustomReg.get(trophyEntry.selectedAssetId), "AI generated asset persisted in registry");
    // Repeat run reuses registered asset without regenerating
    const aiPrepared2 = await prepareAssetsForStoryPlan(schoolPlan, schoolCanon.story, {
      rootDir,
      registry: aiCustomReg,
      directorProvider: aiDirProvider,
      enableProceduralBlender: true,
      generationRouter: new GenerationRouter([mockLocalServer]),
      generatedDir: path.join(tmpDir, "ai_generated"),
      blenderRunner: new BlenderProceduralRunner({ rootDir, outputDir: path.join(tmpDir, "ai_proc"), previewDir: path.join(tmpDir, "ai_prev") }),
      processor: new AssetProcessor({ rootDir, processedRoot: path.join(tmpDir, "ai_processed") }),
      renderPreviews: false,
    });
    assert.equal(localGenCalls, 1, "repeat run reuses registered AI artifact instead of calling generator again");
    assert.equal(verifyManifestReproducibility(aiPrepared1[0].manifest, aiPrepared2[0].manifest), true);

    // H4 (Step 4 & 5): Condition suitability rejects clean V2 environments/buildings/props & uses abandoned_classroom_shell
    const envItem = preResolution.items.find((i) => i.need.id.includes("env_classroom"));
    assert.equal(envItem?.status, "fallback_required", "clean V2 classroom rejected for abandoned classroom brief");
    assert.equal(envItem?.fallbackPlan?.proceduralRecipe, "abandoned_classroom_shell");
    const overrideResolution = resolveSceneAssets(
      {
        ...briefs[0],
        requirements: [{ ...briefs[0].requirements.find((r) => r.id.includes("env_classroom"))!, allowConditionOverride: true }],
      },
      v2Registry,
    );
    assert.equal(overrideResolution.items[0].selectedAsset?.id, "v2_town_classroom_real", "allowConditionOverride=true explicitly allows fallback");
    const resolvedEnvEntry = prepared1[0].manifest.entries.find((e) => e.needId.includes("env_classroom"));
    assert.ok(resolvedEnvEntry?.selectedAssetId?.includes("abandoned_classroom_shell"), "abandoned scene resolves enclosed abandoned_classroom_shell");
    const shellGlbAbs = path.resolve(rootDir, resolvedEnvEntry!.filePath!);
    const shellInspect = inspectGlbFile(shellGlbAbs, resolvedEnvEntry!.selectedAssetId!);
    assert.ok(shellInspect.nodeNames.some((n) => n.includes("ShellRearWall")), "enclosed shell has rear wall");
    assert.ok(shellInspect.nodeNames.some((n) => n.includes("ShellCeilingDeck")), "enclosed shell has ceiling deck");

    // H5 (Step 7 & 8): Manifest field sensitivity, verifyManifestDiskIntegrity, acquisition tamper/stream limits, targetScaleMeters
    const modifiedBrief = {
      ...prepared1[0].brief,
      requirements: prepared1[0].brief.requirements.map((r, i) => (i === 0 ? { ...r, quantity: r.quantity + 1 } : r)),
    };
    const modifiedQtyManifest = buildSceneAssetManifest(modifiedBrief, resolveSceneAssets(modifiedBrief, runReg1));
    assert.notEqual(modifiedQtyManifest.manifestHash, prepared1[0].manifest.manifestHash, "manifestHash reflects quantity changes");

    // Disk integrity pass & tamper detection on copied manifest asset
    const integrityTargetPath = path.resolve(tmpDir, "tamper_check.glb");
    fs.copyFileSync(glbA, integrityTargetPath);
    const tamperSeed = {
      ...prepared1[0].manifest,
      entries: [{ ...prepared1[0].manifest.entries[0], filePath: integrityTargetPath, format: "glb" as const, contentHash: sha256File(integrityTargetPath) }],
    };
    const tamperSeedHash = computeManifestHash(tamperSeed);
    const tamperManifest = {
      ...tamperSeed,
      manifestHash: tamperSeedHash,
      manifestId: `${tamperSeed.sceneId}_manifest_${tamperSeedHash.slice(0, 12)}`,
    };
    assert.equal(verifyManifestDiskIntegrity(tamperManifest, rootDir).ok, true);
    fs.writeFileSync(integrityTargetPath, Buffer.from("TAMPERED_BYTES"));
    const tamperFail = verifyManifestDiskIntegrity(tamperManifest, rootDir);
    assert.equal(tamperFail.ok, false, "verifyManifestDiskIntegrity catches modified file on disk");
    assert.equal(tamperFail.diagnostics[0].code, "manifest.hash_mismatch");

    // AcquisitionManager cache SHA-256 verification catches tampered cached asset and reacquires
    let acqDownloads = 0;
    const acqTamperMock = makeControlledTestTransport((urlPath) => {
      acqDownloads++;
      if (urlPath.includes("stream_over")) {
        return {
          statusCode: 200,
          bodyChunks: [Buffer.alloc(700), Buffer.alloc(700)],
        };
      }
      return { statusCode: 200, body: fs.readFileSync(glbA) };
    });
    const acqTamper = new ExternalAcquisitionManager({
      rootDir: tmpDir,
      policy: { maxDownloadBytes: 1024 },
      transport: acqTamperMock.transport,
    });
    const tReg = new AssetRegistry(null);
    const tCand: ExternalAssetCandidate = {
      ...baseExt,
      externalId: "tamper_dl",
      downloadUrl: "https://dl.polyhaven.org/ok.glb",
    };
    assert.equal((await acqTamper.acquire(tCand, tReg)).ok, true);
    assert.equal(acqDownloads, 1);
    const storedDlPath = path.resolve(tmpDir, tReg.get("tamper_dl")!.filePath);
    fs.writeFileSync(storedDlPath, Buffer.from("CORRUPTED_ON_DISK"));
    const reacquired = await acqTamper.acquire(tCand, tReg);
    assert.equal(reacquired.ok, true);
    assert.equal(reacquired.fromCache, false, "tampered cache invalidated and reacquired");
    assert.equal(acqDownloads, 2);

    const streamTooBig = await acqTamper.acquire({ ...baseExt, externalId: "stream_big", downloadUrl: "https://dl.polyhaven.org/stream_over.glb" }, tReg);
    assert.equal(streamTooBig.ok, false, "streaming byte limit enforced mid-stream");
    const streamBigDir = path.join(tmpDir, "public/assets_6c/acquired/polyhaven/stream_big");
    const partFiles = fs.existsSync(streamBigDir) ? fs.readdirSync(streamBigDir).filter((f) => f.endsWith(".part")) : [];
    assert.equal(partFiles.length, 0, "aborted stream download leaves zero .part files behind");

    // Blender targetScaleMeters scaling verification
    const scaledCrate = await blender.buildAsset({
      id: "test_scaled_crate",
      recipe: "custom_prop",
      category: "prop",
      name: "Scaled Crate",
      description: "Verify targetScaleMeters",
      tags: ["crate"],
      targetScaleMeters: [1.4, 0.9, 0.7],
      renderPreview: false,
    });
    assert.equal(scaledCrate.ok, true, JSON.stringify(scaledCrate.diagnostics));
    const bbSize = scaledCrate.record!.boundingBox!.size;
    assert.ok(Math.abs(bbSize[0] - 1.4) < 0.03 && Math.abs(bbSize[1] - 0.9) < 0.03 && Math.abs(bbSize[2] - 0.7) < 0.03, `targetScaleMeters honored (got ${bbSize.join(",")})`);

    // Draco + compressed texture & unsupported MIME diagnostic checks
    function writeCustomGlbWithJson(outPath: string, gltfJson: Record<string, any>, extraBin: Buffer = Buffer.alloc(0)) {
      let j = JSON.stringify(gltfJson);
      while (Buffer.byteLength(j, "utf8") % 4 !== 0) j += " ";
      const jb = Buffer.from(j, "utf8");
      const padExtra = extraBin.length % 4 === 0 ? extraBin : Buffer.concat([extraBin, Buffer.alloc(4 - (extraBin.length % 4))]);
      const total = 20 + jb.length + (padExtra.length > 0 ? 8 + padExtra.length : 0);
      const out = Buffer.alloc(total);
      out.write("glTF", 0, "ascii");
      out.writeUInt32LE(2, 4);
      out.writeUInt32LE(out.length, 8);
      out.writeUInt32LE(jb.length, 12);
      out.writeUInt32LE(0x4e4f534a, 16);
      jb.copy(out, 20);
      if (padExtra.length > 0) {
        const bOff = 20 + jb.length;
        out.writeUInt32LE(padExtra.length, bOff);
        out.writeUInt32LE(0x004e4942, bOff + 4);
        padExtra.copy(out, bOff + 8);
      }
      fs.writeFileSync(outPath, out);
    }

    const dracoGlb = path.join(tmpDir, "draco_tag.glb");
    writeCustomGlbWithJson(dracoGlb, { asset: { version: "2.0" }, extensionsUsed: ["KHR_draco_mesh_compression"], meshes: [], scenes: [{}] });
    assert.ok(inspectGlbFile(dracoGlb).diagnostics.some((d) => d.code === "glb.draco_compressed" && d.severity === "warning"), "explicit warning emitted for KHR_draco_mesh_compression");

    // KHR_texture_basisu without decoded dimensions -> explicit warning, unknown dimensions (0x0)
    const basisGlb = path.join(tmpDir, "basisu_tex.glb");
    const ktxHdr = Buffer.alloc(32);
    Buffer.from([0xab, 0x4b, 0x54, 0x58, 0x20, 0x32, 0x30, 0xbb, 0x0d, 0x0a, 0x1a, 0x0a]).copy(ktxHdr, 0);
    ktxHdr.writeUInt32LE(1024, 20);
    ktxHdr.writeUInt32LE(1024, 24);
    const triBin = Buffer.alloc(104);
    [0, 0, 0, 0.5, 1, 0, -0.5, 0, 0.5].forEach((v, i) => triBin.writeFloatLE(v, i * 4));
    [0, 1, 0, 0, 1, 0, 0, 1, 0].forEach((v, i) => triBin.writeFloatLE(v, 36 + i * 4));
    [0, 0, 1, 0, 0, 1].forEach((v, i) => triBin.writeFloatLE(v, 72 + i * 4));
    [0, 1, 2].forEach((v, i) => triBin.writeUInt16LE(v, 96 + i * 2));
    writeCustomGlbWithJson(
      basisGlb,
      {
        asset: { version: "2.0" },
        extensionsUsed: ["KHR_texture_basisu", "EXT_meshopt_compression"],
        scene: 0,
        scenes: [{ nodes: [0] }],
        nodes: [{ name: "BasisMesh", mesh: 0 }],
        meshes: [{ name: "BasisMesh", primitives: [{ attributes: { POSITION: 0, NORMAL: 1, TEXCOORD_0: 2 }, indices: 3 }] }],
        buffers: [{ byteLength: 104 + ktxHdr.length }],
        bufferViews: [
          { buffer: 0, byteOffset: 0, byteLength: 36 },
          { buffer: 0, byteOffset: 36, byteLength: 36 },
          { buffer: 0, byteOffset: 72, byteLength: 24 },
          { buffer: 0, byteOffset: 96, byteLength: 6 },
          { buffer: 0, byteOffset: 104, byteLength: ktxHdr.length },
        ],
        accessors: [
          { bufferView: 0, componentType: 5126, count: 3, type: "VEC3", min: [-0.5, 0, -0.5], max: [0.5, 1, 0.5] },
          { bufferView: 1, componentType: 5126, count: 3, type: "VEC3" },
          { bufferView: 2, componentType: 5126, count: 3, type: "VEC2" },
          { bufferView: 3, componentType: 5123, count: 3, type: "SCALAR" },
        ],
        images: [{ name: "BasisAlbedo", bufferView: 4, mimeType: "image/ktx2" }],
      },
      Buffer.concat([triBin, ktxHdr]),
    );
    const basisInsp = inspectGlbFile(basisGlb, "basis_asset");
    assert.equal(basisInsp.textureInfo.maxWidth, 0, "untranscoded KTX2 does not claim decoded pixel width");
    assert.equal(basisInsp.textureInfo.maxHeight, 0, "untranscoded KTX2 does not claim decoded pixel height");
    assert.ok(basisInsp.diagnostics.some((d) => d.severity === "warning" && d.code === "glb.compressed_texture_extension" && d.message.includes("KHR_texture_basisu")));
    assert.ok(basisInsp.diagnostics.some((d) => d.severity === "warning" && d.code === "glb.compressed_texture_untranscoded" && d.message.includes("BasisAlbedo")));
    assert.ok(basisInsp.diagnostics.some((d) => d.severity === "info" && d.code === "glb.compressed_extension" && d.message.includes("EXT_meshopt_compression")));

    // Unsupported embedded bufferView MIME type (e.g. image/avif) produces explicit warning
    const avifGlb = path.join(tmpDir, "avif_tex.glb");
    const fakeAvif = Buffer.from("FAKE_AVIF_PAYLOAD_BYTES");
    writeCustomGlbWithJson(
      avifGlb,
      {
        asset: { version: "2.0" },
        scene: 0,
        scenes: [{ nodes: [0] }],
        nodes: [{ name: "AvifMesh", mesh: 0 }],
        meshes: [{ name: "AvifMesh", primitives: [{ attributes: { POSITION: 0, NORMAL: 1, TEXCOORD_0: 2 }, indices: 3 }] }],
        buffers: [{ byteLength: 104 + fakeAvif.length }],
        bufferViews: [
          { buffer: 0, byteOffset: 0, byteLength: 36 },
          { buffer: 0, byteOffset: 36, byteLength: 36 },
          { buffer: 0, byteOffset: 72, byteLength: 24 },
          { buffer: 0, byteOffset: 96, byteLength: 6 },
          { buffer: 0, byteOffset: 104, byteLength: fakeAvif.length },
        ],
        accessors: [
          { bufferView: 0, componentType: 5126, count: 3, type: "VEC3", min: [-0.5, 0, -0.5], max: [0.5, 1, 0.5] },
          { bufferView: 1, componentType: 5126, count: 3, type: "VEC3" },
          { bufferView: 2, componentType: 5126, count: 3, type: "VEC2" },
          { bufferView: 3, componentType: 5123, count: 3, type: "SCALAR" },
        ],
        images: [{ name: "AvifColor", bufferView: 4, mimeType: "image/avif" }],
      },
      Buffer.concat([triBin, fakeAvif]),
    );
    const avifInsp = inspectGlbFile(avifGlb, "avif_asset");
    assert.ok(avifInsp.diagnostics.some((d) => d.severity === "warning" && d.code === "glb.unsupported_image_mime" && d.message.includes("image/avif") && d.message.includes("AvifColor")));
    assert.equal(avifInsp.textureInfo.maxWidth, 0);

    // Supported embedded PNG preserves dimensions cleanly with zero unsupported-format warnings
    const pngGlb = path.join(tmpDir, "png_tex.glb");
    writeCustomGlbWithJson(
      pngGlb,
      {
        asset: { version: "2.0" },
        scene: 0,
        scenes: [{ nodes: [0] }],
        nodes: [{ name: "PngMesh", mesh: 0 }],
        meshes: [{ name: "PngMesh", primitives: [{ attributes: { POSITION: 0, NORMAL: 1, TEXCOORD_0: 2 }, indices: 3 }] }],
        buffers: [{ byteLength: 104 + minimalPng.length }],
        bufferViews: [
          { buffer: 0, byteOffset: 0, byteLength: 36 },
          { buffer: 0, byteOffset: 36, byteLength: 36 },
          { buffer: 0, byteOffset: 72, byteLength: 24 },
          { buffer: 0, byteOffset: 96, byteLength: 6 },
          { buffer: 0, byteOffset: 104, byteLength: minimalPng.length },
        ],
        accessors: [
          { bufferView: 0, componentType: 5126, count: 3, type: "VEC3", min: [-0.5, 0, -0.5], max: [0.5, 1, 0.5] },
          { bufferView: 1, componentType: 5126, count: 3, type: "VEC3" },
          { bufferView: 2, componentType: 5126, count: 3, type: "VEC2" },
          { bufferView: 3, componentType: 5123, count: 3, type: "SCALAR" },
        ],
        images: [{ name: "OkPng", bufferView: 4, mimeType: "image/png" }],
      },
      Buffer.concat([triBin, minimalPng]),
    );
    const pngInsp = inspectGlbFile(pngGlb, "png_asset");
    assert.equal(pngInsp.textureInfo.maxWidth, 4);
    assert.equal(pngInsp.textureInfo.maxHeight, 4);
    assert.ok(!pngInsp.diagnostics.some((d) => d.code === "glb.unsupported_image_mime" || d.code === "glb.compressed_texture_untranscoded"));

    // H6 (Final Hardening 1): Standalone Manifest Self-Hash Verification
    const selfBaseFile = path.join(tmpDir, "self_hash_asset.glb");
    fs.copyFileSync(glbA, selfBaseFile);
    const selfEntry = {
      ...prepared1[0].manifest.entries[0],
      selectedAssetId: "self_hash_asset",
      filePath: selfBaseFile,
      format: "glb" as const,
      contentHash: sha256File(selfBaseFile),
    };
    const selfSeed = { ...prepared1[0].manifest, entries: [selfEntry] };
    const selfHash = computeManifestHash(selfSeed);
    const validSelfManifest = {
      ...selfSeed,
      manifestHash: selfHash,
      manifestId: `${selfSeed.sceneId}_manifest_${selfHash.slice(0, 12)}`,
      requiredCount: 1,
      resolvedCount: 1,
      unresolvedCount: 0,
    };
    assert.equal(verifyManifestSelfHash(validSelfManifest).valid, true);
    assert.equal(verifyManifestDiskIntegrity(validSelfManifest, rootDir).ok, true);

    const moodTampered = { ...validSelfManifest, visualMood: "tampered_sunny_mood" };
    const moodCheck = verifyManifestDiskIntegrity(moodTampered, rootDir);
    assert.equal(moodCheck.ok, false);
    assert.equal(moodCheck.manifestHashValid, false);
    assert.ok(moodCheck.diagnostics.some((d) => d.code === "manifest.metadata_hash_mismatch"));

    const covTampered = { ...validSelfManifest, coveragePassed: !validSelfManifest.coveragePassed };
    const covCheck = verifyManifestDiskIntegrity(covTampered, rootDir);
    assert.equal(covCheck.ok, false);
    assert.ok(covCheck.diagnostics.some((d) => d.code === "manifest.metadata_hash_mismatch"));

    const qtyTampered = { ...validSelfManifest, entries: [{ ...selfEntry, quantity: selfEntry.quantity + 5 }] };
    const qtyCheck = verifyManifestDiskIntegrity(qtyTampered, rootDir);
    assert.equal(qtyCheck.ok, false);
    assert.ok(qtyCheck.diagnostics.some((d) => d.code === "manifest.metadata_hash_mismatch"));

    const rehashedMood = computeManifestHash(moodTampered);
    const validRehashedManifest = {
      ...moodTampered,
      manifestHash: rehashedMood,
      manifestId: `${moodTampered.sceneId}_manifest_${rehashedMood.slice(0, 12)}`,
    };
    assert.equal(verifyManifestSelfHash(validRehashedManifest).valid, true);
    assert.equal(verifyManifestDiskIntegrity(validRehashedManifest, rootDir).ok, true);

    fs.writeFileSync(selfBaseFile, Buffer.from("DISK_CORRUPTED"));
    const diskFailAfterSelfValid = verifyManifestDiskIntegrity(validSelfManifest, rootDir);
    assert.equal(diskFailAfterSelfValid.ok, false);
    assert.equal(diskFailAfterSelfValid.manifestHashValid, true, "file tamper leaves manifestHashValid=true while catching asset_file hash_mismatch");
    assert.ok(diskFailAfterSelfValid.mismatches.some((m) => m.kind === "asset_file") && diskFailAfterSelfValid.diagnostics.some((d) => d.code === "manifest.hash_mismatch"));

    // H7 & H8: Redirect, Private-Network & DNS-Rebinding Socket Pinning Tests
    const blockedRedirectTargets = [
      "http://127.0.0.1:8080/internal.glb",
      "http://localhost:3000/internal.glb",
      "http://10.0.0.5/internal.glb",
      "http://172.16.4.2/internal.glb",
      "http://192.168.1.25/internal.glb",
      "http://169.254.169.254/latest/meta-data",
      "http://[::1]:8080/internal.glb",
      "http://[fd12:3456:789a::1]/internal.glb",
      "http://[::ffff:127.0.0.1]/internal.glb",
      "https://evil-unapproved-cdn.example/payload.glb",
    ];
    for (let idx = 0; idx < blockedRedirectTargets.length; idx++) {
      const target = blockedRedirectTargets[idx];
      let leakedToTarget = false;
      const redirMock = makeControlledTestTransport((_urlPath, opts) => {
        if (opts.hostname === "cdn.polyhaven.org") {
          return { statusCode: 302, headers: { location: target } };
        }
        leakedToTarget = true;
        return { statusCode: 200, body: fs.readFileSync(glbA) };
      });
      const redirAcq = new ExternalAcquisitionManager({ rootDir: tmpDir, transport: redirMock.transport });
      const r = await redirAcq.acquire(
        { ...baseExt, externalId: `blk_redir_${idx}`, downloadUrl: "https://cdn.polyhaven.org/start.glb" },
        new AssetRegistry(null),
      );
      assert.equal(r.ok, false, `redirect target ${target} must be blocked`);
      assert.equal(leakedToTarget, false, `blocked redirect target ${target} must never be dialed`);
    }

    // DNS lookup returning private IP for approved host rejects before TCP connect
    const dnsPrivateMock = makeControlledTestTransport(() => ({ statusCode: 200, body: fs.readFileSync(glbA) }), async () => ["10.20.30.40"]);
    const dnsAcq = new ExternalAcquisitionManager({ rootDir: tmpDir, transport: dnsPrivateMock.transport });
    const dnsRes = await dnsAcq.acquire(
      { ...baseExt, externalId: "dns_priv", downloadUrl: "https://dl.polyhaven.org/a.glb" },
      new AssetRegistry(null),
    );
    assert.equal(dnsRes.ok, false);
    assert.equal(dnsPrivateMock.captured.length, 0);
    assert.ok(dnsRes.diagnostics.some((d) => d.code === "acquisition.unsafe_redirect"));

    // Approved public-to-public redirect succeeds cleanly across verified Poly Haven domains
    const pubRedirMock = makeControlledTestTransport((_urlPath, opts) => {
      if (opts.hostname === "polyhaven.com") {
        return { statusCode: 302, headers: { location: "https://cdn.polyhaven.org/final.glb" } };
      }
      return { statusCode: 200, body: fs.readFileSync(glbA) };
    });
    const pubRedirAcq = new ExternalAcquisitionManager({ rootDir: tmpDir, transport: pubRedirMock.transport });
    const pubRedirRes = await pubRedirAcq.acquire(
      { ...baseExt, externalId: "pub_redir_ok", downloadUrl: "https://polyhaven.com/r/asset.glb" },
      new AssetRegistry(null),
    );
    assert.equal(pubRedirRes.ok, true, JSON.stringify(pubRedirRes.diagnostics));

    // 1. TOCTOU DNS rebinding on approved domain (call 1 public 104.21.10.2 -> call 2 private 127.0.0.1)
    let rebindCalls = 0;
    const rebindMock = makeControlledTestTransport(
      () => ({ statusCode: 200, headers: { "content-type": "model/gltf-binary" }, bodyChunks: [fs.readFileSync(glbA)] }),
      async () => {
        rebindCalls++;
        return rebindCalls === 1 ? ["104.21.10.2"] : ["127.0.0.1"];
      },
    );
    const rebindAcq = new ExternalAcquisitionManager({ rootDir: tmpDir, transport: rebindMock.transport });
    const rebindRes = await rebindAcq.acquire(
      { ...baseExt, externalId: "rebind_pinned", downloadUrl: "https://dl.polyhaven.org/prop.glb" },
      new AssetRegistry(null),
    );
    assert.equal(rebindRes.ok, true, JSON.stringify(rebindRes.diagnostics));
    assert.equal(rebindCalls, 1, "DNS resolved once per hop; rebound second lookup never occurs");
    assert.equal(rebindMock.captured.length, 1);
    assert.equal(rebindMock.captured[0].opts.hostname, "dl.polyhaven.org");
    assert.equal(rebindMock.captured[0].opts.servername, "dl.polyhaven.org");
    assert.equal(rebindMock.captured[0].opts.headers.Host, "dl.polyhaven.org");
    assert.equal(rebindMock.captured[0].opts.agent, false);
    assert.deepEqual(rebindMock.captured[0].pinnedSingle, { address: "104.21.10.2", family: 4 });
    assert.deepEqual(rebindMock.captured[0].pinnedAll, [{ address: "104.21.10.2", family: 4 }]);

    // 2. Mixed public/private DNS answers rejected before TCP connect
    for (let i = 0; i < 2; i++) {
      const mixedMock = makeControlledTestTransport(
        () => ({ statusCode: 200, body: fs.readFileSync(glbA) }),
        async () => (i === 0 ? ["104.21.10.2", "10.0.0.5"] : ["2606:4700::1", "::ffff:127.0.0.1"]),
      );
      const mixedAcq = new ExternalAcquisitionManager({ rootDir: tmpDir, transport: mixedMock.transport });
      const mr = await mixedAcq.acquire(
        { ...baseExt, externalId: `multi_priv_${i}`, downloadUrl: "https://dl.polyhaven.org/p.glb" },
        new AssetRegistry(null),
      );
      assert.equal(mr.ok, false);
      assert.equal(mixedMock.captured.length, 0);
      assert.ok(mr.diagnostics.some((d) => d.code === "acquisition.unsafe_redirect"));
    }

    // 3. Multi-hop redirect pinning per verified Poly Haven hop & rejection on non-public redirect DNS
    const hopMock = makeControlledTestTransport(
      (_urlPath, opts) =>
        opts.hostname === "polyhaven.com"
          ? { statusCode: 302, headers: { location: "https://cdn.polyhaven.org/files/model.glb" } }
          : { statusCode: 200, body: fs.readFileSync(glbA) },
      async (h) => (h === "polyhaven.com" ? ["104.21.10.1"] : ["172.67.1.5"]),
    );
    const hopAcq = new ExternalAcquisitionManager({ rootDir: tmpDir, transport: hopMock.transport });
    const hopRes = await hopAcq.acquire(
      { ...baseExt, externalId: "pinned_hop_ok", downloadUrl: "https://polyhaven.com/r/model.glb" },
      new AssetRegistry(null),
    );
    assert.equal(hopRes.ok, true, JSON.stringify(hopRes.diagnostics));
    assert.equal(hopMock.captured.length, 2);
    assert.equal(hopMock.captured[0].opts.servername, "polyhaven.com");
    assert.deepEqual(hopMock.captured[0].pinnedSingle, { address: "104.21.10.1", family: 4 });
    assert.equal(hopMock.captured[1].opts.servername, "cdn.polyhaven.org");
    assert.deepEqual(hopMock.captured[1].pinnedSingle, { address: "172.67.1.5", family: 4 });

    const badHopMock = makeControlledTestTransport(
      (_urlPath, opts) =>
        opts.hostname === "polyhaven.com"
          ? { statusCode: 302, headers: { location: "https://cdn.polyhaven.org/model.glb" } }
          : { statusCode: 200, body: fs.readFileSync(glbA) },
      async (h) => (h === "polyhaven.com" ? ["104.21.10.1"] : ["192.168.0.20"]),
    );
    const badHopAcq = new ExternalAcquisitionManager({ rootDir: tmpDir, transport: badHopMock.transport });
    const badHopRes = await badHopAcq.acquire(
      { ...baseExt, externalId: "pinned_hop_bad", downloadUrl: "https://polyhaven.com/r/model.glb" },
      new AssetRegistry(null),
    );
    assert.equal(badHopRes.ok, false);
    assert.equal(badHopMock.captured.length, 1);

    // 4. Premature stream close cleans up .part cleanly
    const abortMock = makeControlledTestTransport(() => ({
      statusCode: 200,
      headers: { "content-length": "500" },
      bodyChunks: [Buffer.from([1, 2, 3, 4])],
      emitPrematureClose: true,
    }));
    const abortAcq = new ExternalAcquisitionManager({ rootDir: tmpDir, transport: abortMock.transport });
    const abortRes = await abortAcq.acquire(
      { ...baseExt, externalId: "premature_close", downloadUrl: "https://dl.polyhaven.org/part.glb" },
      new AssetRegistry(null),
    );
    assert.equal(abortRes.ok, false);
    const prematureDir = path.join(tmpDir, "public/assets_6c/acquired/polyhaven/premature_close");
    const leftoverParts = fs.existsSync(prematureDir) ? fs.readdirSync(prematureDir).filter((f) => f.endsWith(".part")) : [];
    assert.equal(leftoverParts.length, 0);

    // H9 (Complete External Network Allowlist, Custom Transport Bypass Rejection & Symlink Protection)
    // A. Custom fetchFn injection prohibited across acquisition manager, catalog adapters, and generation providers
    assert.throws(() => new ExternalAcquisitionManager({ fetchFn: fetch } as any), /SecurityError/);
    assert.throws(() => new PolyHavenClient({ fetchFn: fetch } as any), /SecurityError/);
    assert.throws(() => new AmbientCGClient({ fetchFn: fetch } as any), /SecurityError/);
    assert.throws(() => new SketchfabAdapter({ fetchFn: fetch } as any), /SecurityError/);
    assert.throws(() => new MeshyGenerationProvider({ apiKey: "k", fetchFn: fetch } as any), /SecurityError/);
    assert.throws(() => new Tripo3DGenerationProvider({ apiKey: "k", fetchFn: fetch } as any), /SecurityError/);
    assert.throws(() => new LocalTripoSRProvider({ endpoint: "http://127.0.0.1:7865", fetchFn: fetch } as any), /SecurityError/);

    // B. Weakened SecureHttpClient policies rejected cleanly
    assert.throws(
      () => new ExternalAcquisitionManager({ client: new SecureHttpClient({ allowedHosts: new Set(["evil.com"]), requireHttps: true }) }),
      /SecurityError/,
    );
    assert.throws(
      () => new ExternalAcquisitionManager({ client: new SecureHttpClient({ allowedHosts: TRUSTED_ACQUISITION_HOSTS, requireHttps: false }) }),
      /SecurityError/,
    );
    assert.throws(
      () => new ExternalAcquisitionManager({ client: new SecureHttpClient({ allowedHosts: TRUSTED_ACQUISITION_HOSTS, requireHttps: true, allowIpLiterals: true }) }),
      /SecurityError/,
    );

    // C. Trusted hosts allow/reject checks: Poly Haven, ambientCG, deceptive variations, URL creds, HTTP downgrade, companion URLs, Sketchfab direct download
    const { transport: trustOkTransport } = makeControlledTestTransport(() => ({ statusCode: 200, body: fs.readFileSync(glbA) }));
    const trustAcq = new ExternalAcquisitionManager({ rootDir: tmpDir, transport: trustOkTransport });

    assert.equal(
      (await trustAcq.acquire({ ...baseExt, externalId: "ph_dl_ok", downloadUrl: "https://dl.polyhaven.org/file/ph-assets/Models/glb/prop.glb" }, new AssetRegistry(null))).ok,
      true,
    );
    assert.equal(
      (await trustAcq.acquire({ ...baseExt, externalId: "acg_cdn_ok", source: "ambientcg", downloadUrl: "https://cdn.ambientcg.com/Wood051.glb" }, new AssetRegistry(null))).ok,
      true,
    );
    assert.equal(
      (await trustAcq.acquire({ ...baseExt, externalId: "acg_struffel_ok", source: "ambientcg", downloadUrl: "https://acg-media.struffelproductions.com/Wood051.glb" }, new AssetRegistry(null))).ok,
      true,
    );

    const deceptiveOrUntrusted = [
      "https://example.com/prop.glb",
      "https://api.polyhaven.com.attacker.example/prop.glb",
      "https://evil-polyhaven.org/prop.glb",
      "https://ambientcg.com.evil.example/tex.png",
      "https://dl.polyhaven.org@evil.example/prop.glb",
      "https://user:pass@dl.polyhaven.org/prop.glb",
      "http://dl.polyhaven.org/prop.glb",
      "https://104.21.10.2/prop.glb",
    ];
    for (let i = 0; i < deceptiveOrUntrusted.length; i++) {
      const badRes = await trustAcq.acquire(
        { ...baseExt, externalId: `untrusted_${i}`, downloadUrl: deceptiveOrUntrusted[i] },
        new AssetRegistry(null),
      );
      assert.equal(badRes.ok, false, `untrusted/deceptive URL must fail: ${deceptiveOrUntrusted[i]}`);
    }

    // Unapproved companion URL rejected before downloading
    const badCompRes = await trustAcq.acquire(
      {
        ...baseExt,
        externalId: "bad_comp_host",
        downloadUrl: "https://dl.polyhaven.org/ok_main.glb",
        companionFiles: { "tex.png": "https://evil-cdn.example/tex.png" },
      },
      new AssetRegistry(null),
    );
    assert.equal(badCompRes.ok, false);
    assert.ok(badCompRes.diagnostics.some((d) => d.code === "acquisition.untrusted_host"));

    // Sketchfab direct acquisition rejected even if a candidate carries a downloadUrl
    const sfDirectRej = await trustAcq.acquire(
      { ...baseExt, externalId: "sf_block", source: "sketchfab", downloadUrl: "https://dl.polyhaven.org/spoof.glb" },
      new AssetRegistry(null),
    );
    assert.equal(sfDirectRej.ok, false);
    assert.ok(sfDirectRej.diagnostics.some((d) => d.code === "acquisition.source_not_downloadable"));

    // D. Catalog adapters strip malicious API response URLs, clamp pagination, and reject off-host API results
    const evilPhMock = makeControlledTestTransport((urlPath) => {
      if (urlPath.includes("/assets?")) {
        return { statusCode: 200, body: JSON.stringify({ table: { name: "Table", categories: ["furniture"], tags: ["table"] } }) };
      }
      return {
        statusCode: 200,
        body: JSON.stringify({
          gltf: {
            "1k": {
              gltf: {
                url: "https://dl.polyhaven.org/table.gltf",
                include: {
                  "../escape.bin": { url: "https://dl.polyhaven.org/escape.bin" },
                  "evil.png": { url: "https://attacker.example/evil.png" },
                  "ok.bin": { url: "https://dl.polyhaven.org/table.bin" },
                },
              },
            },
          },
        }),
      };
    });
    const evilPhCandidates = await new PolyHavenClient({ transport: evilPhMock.transport }).search({ keywords: ["table"], category: "furniture" });
    assert.equal(evilPhCandidates.length, 1);
    assert.deepEqual(Object.keys(evilPhCandidates[0].companionFiles ?? {}), ["ok.bin"], "unsafe include paths & off-host companion URLs stripped");

    const acgLimitMock = makeControlledTestTransport(() => ({ statusCode: 200, body: JSON.stringify({ foundAssets: [] }) }));
    await new AmbientCGClient({ transport: acgLimitMock.transport }).search({ keywords: ["wood"], limit: 99999 });
    assert.ok(String(acgLimitMock.captured[0].opts.path).includes("limit=25"), "ambientCG pagination limit clamped");

    // E. Symlink escape protection inside glTF dependencies & acquisition cache
    assert.equal(POLYHAVEN_TRUSTED_HOSTS.every((h) => isApprovedHost(h, TRUSTED_ACQUISITION_HOSTS)), true);
    assert.ok(MESHY_TRUSTED_HOSTS.includes("api.meshy.ai"));
    const escapeOutside = path.join(tmpDir, "outside_secret");
    fs.mkdirSync(escapeOutside, { recursive: true });
    fs.writeFileSync(path.join(escapeOutside, "secret.png"), minimalPng);
    const symGltfDir = path.join(tmpDir, "sym_gltf_dir");
    fs.mkdirSync(symGltfDir, { recursive: true });
    fs.symlinkSync(escapeOutside, path.join(symGltfDir, "linked_out"), "dir");
    const symGltfPath = path.join(symGltfDir, "esc.gltf");
    fs.writeFileSync(symGltfPath, JSON.stringify({ ...validGltfDoc, buffers: [{ uri: "mesh.bin", byteLength: 102 }], images: [{ uri: "linked_out/secret.png" }] }));
    fs.writeFileSync(path.join(symGltfDir, "mesh.bin"), gltfBin);
    assert.equal(inspectGltfFile(symGltfPath, "sym_esc").valid, false, "symlink escaping glTF base directory rejected");

    console.log("Phase 6C asset intelligence, acquisition, generation boundaries, Blender procedural build, processing, and manifest tests passed.");
  } finally {
    fs.rmSync(tmpDir, { recursive: true, force: true });
  }
}

main().catch((err) => {
  console.error(err);
  process.exitCode = 1;
});
