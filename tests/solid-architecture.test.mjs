import assert from "node:assert/strict";
import test from "node:test";
import * as facadeRepo from "../js/banners.repository.js";
import * as bannersStore from "../js/repositories/banners-store.js";
import * as mediaStore from "../js/repositories/media-store.js";
import * as settingsStore from "../js/repositories/settings-store.js";
import * as imageOptimizer from "../js/media/image-optimizer.js";
import * as objectUrlRegistry from "../js/storage/object-url-registry.js";
import { openDB } from "../js/storage/idb-client.js";
import * as facadeLayers from "../js/banner-layers.js";
import * as layerModel from "../js/layers/layer-model.js";
import { initAdmin } from "../js/admin.js";
import { VISUAL_TEMPLATES, createAdminState } from "../js/admin/admin-state.js";
import { readBrand, saveBrand } from "../js/brand.js";
import { IDENTITY_VERSION } from "../js/brand-settings.js";
import { normalizeTrack, sceneTiming } from "../js/scene-config.js";
import {
  registerAmbientEffect,
  registerPhaseEffect,
  registerTransitionPreset,
  sampleTrack,
  transitionFrames,
} from "../js/scene-motion.js";

test("Repository facade preserves all segregated store exports (S1)", () => {
  for (const [mod, keys] of [
    [bannersStore, ["getAllBanners", "getActiveBanners", "saveBanner", "deleteBanner", "reorderBanners", "resolveBannerMedia"]],
    [mediaStore, ["builtinMediaList", "getMediaList", "saveMediaItem", "checkMediaUsage", "deleteMediaItem"]],
    [settingsStore, ["defaultSettings", "getSettings", "saveSettings", "getTeam", "getTeamPresentation", "saveTeamMember", "saveTeamPhoto"]],
    [imageOptimizer, ["optimizeImageInBrowser", "prepareLibraryImage"]],
    [objectUrlRegistry, ["revokeAllMediaUrls", "revokeUnusedMediaUrls"]],
  ]) {
    for (const key of keys) {
      assert.equal(facadeRepo[key], mod[key], `Missing or mismatched facade export: ${key}`);
    }
  }
});

test("Layer facade preserves domain exports and createLayerDescriptor unifies structural and graphic layers (S2 LSP)", () => {
  for (const key of [
    "STRUCTURAL_LAYER_IDS",
    "LayerHistoryManager",
    "normalizeContentLayers",
    "normalizeGraphicLayer",
    "detectLayerInterferences",
    "computeMagneticSnap",
    "createLayerDescriptor",
  ]) {
    assert.equal(facadeLayers[key], layerModel[key], `Missing layer facade export: ${key}`);
  }

  const draft = {
    contentLayers: layerModel.normalizeContentLayers(null, "left"),
    graphicLayers: [
      layerModel.createGraphicLayer({ id: "badge-1", name: "Badge", src: "assets/images/fft-orbita.webp", alignment: "left" }),
    ],
  };

  const structuralDesc = layerModel.createLayerDescriptor(draft, "titleLine1", { alignment: "left", device: "desktop" });
  const graphicDesc = layerModel.createLayerDescriptor(draft, "badge-1", { alignment: "left", device: "desktop" });

  for (const desc of [structuralDesc, graphicDesc]) {
    assert.equal(typeof desc.resolve, "function");
    assert.equal(typeof desc.update, "function");
    assert.equal(typeof desc.copyFromDesktop, "function");
    assert.equal(typeof desc.reset, "function");

    desc.update({ x: 42, y: 33 }, "desktop");
    const resolvedDesktop = desc.resolve("desktop");
    assert.equal(resolvedDesktop.x, 42);
    assert.equal(resolvedDesktop.y, 33);

    desc.copyFromDesktop("mobile");
    const resolvedMobile = desc.resolve("mobile");
    assert.equal(resolvedMobile.x, 42);
    assert.equal(resolvedMobile.y, 33);

    desc.reset();
    assert.notEqual(desc.resolve("desktop").x, 42);
  }
});

test("Admin modules import cleanly in Node without top-level DOM queries (S3 DIP)", () => {
  assert.equal(typeof initAdmin, "function");
  assert.ok(VISUAL_TEMPLATES.cinematic);
  const state = createAdminState();
  assert.equal(state.activeTab, "banners");
  assert.equal(state.wizard.currentStep, 1);
});

test("idb-client rejects cleanly without indexedDB factory (S1 DIP)", async () => {
  await assert.rejects(() => openDB(null), /IndexedDB no está disponible/);
});

test("media-store getMediaList closes db and rejects cleanly when transaction aborts", async () => {
  let closed = false;
  const mockDb = {
    transaction() {
      const tx = {
        objectStore() {
          return { getAll: () => ({}) };
        },
        oncomplete: null,
        onabort: null,
        onerror: null,
      };
      queueMicrotask(() => tx.onabort?.());
      return tx;
    },
    close() {
      closed = true;
    },
  };
  await assert.rejects(() => mediaStore.getMediaList({ dbFactory: async () => mockDb }), /biblioteca multimedia/);
  assert.equal(closed, true);
});

test("scene-motion supports registering new effects and transitions openly (S4 OCP)", () => {
  registerAmbientEffect("pulse-test", (pose, { power }) => {
    pose.scale += power * 0.25;
  });
  registerPhaseEffect("drop-test", (pose, { delta }) => {
    pose.y += delta * 50;
  });
  registerTransitionPreset("custom-wipe", ({ edge }) => {
    edge.clipPath = "inset(0% 100% 0% 0%)";
  });

  const track = normalizeTrack({
    entry: { effect: "fade", duration: 400, intensity: 100 },
    hold: { effect: "fade", duration: 1000, intensity: 100 },
  });
  track.entry.effect = "drop-test";
  track.hold.effect = "pulse-test";
  const timing = sceneTiming(track, 5000);
  const mid = sampleTrack(track, timing, 1200);
  assert.ok(mid.scale > 1.2);

  const frames = transitionFrames("custom-wipe", { intensity: 50, direction: "left" }, false);
  assert.equal(frames[0].clipPath, "inset(0% 100% 0% 0%)");
});

test("brand storage operations support injected storage port without global localStorage (S5 DIP)", () => {
  const store = new Map();
  const mockStorage = {
    getItem: (key) => store.get(key) ?? null,
    setItem: (key, value) => store.set(key, String(value)),
  };

  saveBrand({ name: "FFT Test", accent: "#2563eb", dark: "#080f19" }, mockStorage);
  const loaded = readBrand(mockStorage);
  assert.equal(loaded.name, "FFT Test");
  assert.equal(loaded.identityVersion, IDENTITY_VERSION);
});
