// Set library: a set builds static scenery into a scene from a params object (defaults merged with per-shot overrides).
import type * as THREE from "three";
import plazaDefaults from "../../../params/plaza_defaults.json";
import { Registry } from "../core/registry";
import { buildTabletPlaza, type TabletPlazaParams } from "./tabletPlaza";
import aerialDefaults from "../../../params/aerial_defaults.json";
import { buildAerialKingdoms, type AerialParams } from "./aerialKingdoms";
import { buildTownStreet, FIRE_STREET, WATER_STREET, type TownStreetParams } from "./townStreet";
import { vfx, type Vfx } from "../vfx";
import { buildCourtyard, FIRE_COURTYARD, WATER_COURTYARD, type CourtyardParams } from "./courtyard";
import { buildVolcano, VOLCANO_DEFAULTS, type VolcanoParams } from "./volcano";
import { buildKitchen, KITCHEN_DEFAULTS, type KitchenParams } from "./kitchen";
import { buildNightField, NIGHT_FIELD_DEFAULTS, type NightFieldParams } from "./nightField";
import { BEDROOM_DEFAULTS, buildBedroom, buildDarkHouse, DARK_HOUSE_DEFAULTS, type BedroomParams, type DarkHouseParams } from "./houseInterior";
import { buildAnkleMachinery, buildFootKitchen, buildGiantRobotExterior, buildGreenValley, buildHiddenControlRoom, buildMaintenanceTunnel, type AnkleParams, type ControlRoomParams, type FootKitchenParams, type GiantRobotParams, type TunnelParams, type ValleyParams } from "./robotWorld";
import { buildCoupleBedroom, buildCoupleEntryway, type CoupleBedroomParams, type CoupleEntrywayParams } from "./coupleApartment";
import { buildChurchInterior, buildConfessionBooth, buildMeteorHouse, buildParkDate, type ChurchInteriorParams, type ConfessionBoothParams } from "./churchSet";
import { buildCardMacroDesk, buildCoupleLivingRoom, buildFlowerShop, type CardMacroParams, type LivingRoomParams } from "./flowerWorld";
import { buildAudiologyMacro, buildDiningRoomQuiet, buildKitchenTest, type AudiologyMacroParams, type KitchenTestParams } from "./threeSecondsWorld";
import { buildBlueMugMacro, buildFamilyDiningDinner, type BlueMugMacroParams, type FamilyDiningParams } from "./blueMugWorld";
import { buildEvidenceMacro, buildFuneralChapel, buildHomeInteriors, buildHorrorBasement, buildPolicePrecinct, buildTownStreetPointing, type EvidenceMacroParams, type FuneralChapelParams, type HomeInteriorsParams, type HorrorBasementParams, type TownStreetPointingParams } from "./pointingBodiesWorld";
import { buildBirthdayPatioNight, buildCityCrosswalkTruck, buildCityRooftopCatch, buildGoldenSkyAscent, buildHospitalDelivery, buildReaperMacro, buildSchoolCourtyard, type BirthdayPatioParams, type CrosswalkTruckParams, type GoldenSkyParams, type ReaperMacroParams } from "./grimReaperWorld";
import { buildFestiveBuntingTown, buildLucyBedroom, buildMathClassroom, buildOceanBeach, buildRainyTownStreet, type FestiveTownParams, type LucyBedroomParams, type OceanBeachParams, type RainyTownParams } from "./soulmateWorld";

/** a set may return effects it placed itself (e.g. flames on its fire bowls); the shot updates them every frame */
export type SetBuilder = (scene: THREE.Scene, params: Record<string, unknown>, seed: number) => void | Vfx[];
export const sets = new Registry<SetBuilder>("set");

sets.add("tabletPlaza", (scene, p) => buildTabletPlaza(scene, { ...(plazaDefaults as unknown as TabletPlazaParams), ...p }));
sets.add("nightField", (scene, p) => {
  const q = p as Partial<NightFieldParams>;
  buildNightField(scene, { ground: { ...NIGHT_FIELD_DEFAULTS.ground, ...q.ground }, houses: { ...NIGHT_FIELD_DEFAULTS.houses, ...q.houses }, canal: q.canal });
});
sets.add("aerialKingdoms", (scene, p) => buildAerialKingdoms(scene, { ...(aerialDefaults as unknown as AerialParams), ...p }));

const street = (base: TownStreetParams): SetBuilder => (scene, p, seed) => {
  const q = p as Partial<TownStreetParams> & { flames?: boolean };
  const params: TownStreetParams = {
    seed: q.seed ?? base.seed, ground: { ...base.ground, ...q.ground }, houses: { ...base.houses, ...q.houses },
    kerb: q.kerb === null ? null : base.kerb ? { ...base.kerb, ...q.kerb } : q.kerb ?? null,
    bowls: q.bowls === null ? null : base.bowls ? { ...base.bowls, ...q.bowls } : q.bowls ?? null,
  };
  const { bowlSpots } = buildTownStreet(scene, params);
  if (q.flames === false) return;
  return bowlSpots.map((pos, i) => {
    const f = vfx.get("flame")({ pos, size: 1.5 * (params.bowls?.scale ?? 1), light: i < 3 ? 9 : 0 }, seed + i * 17); // only the nearest bowls carry a light
    scene.add(f.object);
    return f;
  });
};
sets.add("fireStreet", street(FIRE_STREET));
sets.add("waterStreet", street(WATER_STREET));
sets.add("kitchen", (scene, p) => {
  const q = p as Partial<KitchenParams>;
  buildKitchen(scene, { ...KITCHEN_DEFAULTS, ...q, window: { ...KITCHEN_DEFAULTS.window, ...q.window }, table: q.table === null ? null : { ...KITCHEN_DEFAULTS.table!, ...q.table } });
});
sets.add("bedroom", (scene, p) => {
  buildBedroom(scene, { ...BEDROOM_DEFAULTS, ...(p as Partial<BedroomParams>) });
});
sets.add("darkHouse", (scene, p) => {
  buildDarkHouse(scene, { ...DARK_HOUSE_DEFAULTS, ...(p as Partial<DarkHouseParams>) });
});
sets.add("giantRobotExterior", (scene, p, seed) => buildGiantRobotExterior(scene, p as GiantRobotParams, seed));
sets.add("ankleMachinery", (scene, p, seed) => buildAnkleMachinery(scene, p as AnkleParams, seed));
sets.add("maintenanceTunnel", (scene, p) => buildMaintenanceTunnel(scene, p as TunnelParams));
sets.add("hiddenControlRoom", (scene, p) => buildHiddenControlRoom(scene, p as ControlRoomParams));
sets.add("footKitchen", (scene, p) => buildFootKitchen(scene, p as FootKitchenParams));
sets.add("greenValley", (scene, p, seed) => buildGreenValley(scene, p as ValleyParams, seed));
sets.add("coupleBedroom", (scene, p) => buildCoupleBedroom(scene, p as CoupleBedroomParams));
sets.add("coupleEntryway", (scene, p) => buildCoupleEntryway(scene, p as CoupleEntrywayParams));
sets.add("confessionBooth", (scene, p) => buildConfessionBooth(scene, p as ConfessionBoothParams));
sets.add("churchInterior", (scene, p) => buildChurchInterior(scene, p as ChurchInteriorParams));
sets.add("parkDate", (scene, p, seed) => buildParkDate(scene, p, seed));
sets.add("meteorHouse", (scene) => buildMeteorHouse(scene));
sets.add("flowerShop", (scene, p, seed) => buildFlowerShop(scene, p, seed));
sets.add("coupleLivingRoom", (scene, p) => buildCoupleLivingRoom(scene, p as LivingRoomParams));
sets.add("cardMacroDesk", (scene, p) => buildCardMacroDesk(scene, p as CardMacroParams));
sets.add("diningRoomQuiet", (scene) => buildDiningRoomQuiet(scene));
sets.add("kitchenTest", (scene, p) => buildKitchenTest(scene, p as KitchenTestParams));
sets.add("audiologyMacro", (scene, p) => buildAudiologyMacro(scene, p as AudiologyMacroParams));
sets.add("familyDiningDinner", (scene, p) => buildFamilyDiningDinner(scene, p as FamilyDiningParams));
sets.add("blueMugMacro", (scene, p) => buildBlueMugMacro(scene, p as BlueMugMacroParams));
sets.add("townStreetPointing", (scene, p) => buildTownStreetPointing(scene, p as TownStreetPointingParams));
sets.add("funeralChapel", (scene, p) => buildFuneralChapel(scene, p as FuneralChapelParams));
sets.add("policePrecinct", (scene) => buildPolicePrecinct(scene));
sets.add("homeInteriors", (scene, p) => buildHomeInteriors(scene, p as HomeInteriorsParams));
sets.add("horrorBasement", (scene, p) => buildHorrorBasement(scene, p as HorrorBasementParams));
sets.add("evidenceMacro", (scene, p) => buildEvidenceMacro(scene, p as EvidenceMacroParams));
sets.add("schoolCourtyard", (scene, p, seed) => buildSchoolCourtyard(scene, p, seed));
sets.add("hospitalDelivery", (scene, p, seed) => buildHospitalDelivery(scene, p, seed));
sets.add("cityRooftopCatch", (scene, p, seed) => buildCityRooftopCatch(scene, p, seed));
sets.add("rainyTownStreet", (scene, p, seed) => buildRainyTownStreet(scene, p as RainyTownParams, seed));
sets.add("mathClassroom", (scene, p) => buildMathClassroom(scene, p as { frozen?: boolean }));
sets.add("oceanBeach", (scene, p, seed) => buildOceanBeach(scene, p as OceanBeachParams, seed));
sets.add("festiveBuntingTown", (scene, p, seed) => buildFestiveBuntingTown(scene, p as FestiveTownParams, seed));
sets.add("lucyBedroom", (scene, p) => buildLucyBedroom(scene, p as LucyBedroomParams));
sets.add("cityCrosswalkTruck", (scene, p, seed) => buildCityCrosswalkTruck(scene, p as CrosswalkTruckParams, seed));
sets.add("birthdayPatioNight", (scene, p, seed) => buildBirthdayPatioNight(scene, p as BirthdayPatioParams, seed));
sets.add("goldenSkyAscent", (scene, p, seed) => buildGoldenSkyAscent(scene, p as GoldenSkyParams, seed));
sets.add("reaperMacro", (scene, p, seed) => buildReaperMacro(scene, p as ReaperMacroParams, seed));
sets.add("fireCourtyard", (scene, p, seed) => buildCourtyard(scene, { ...FIRE_COURTYARD, ...(p as Partial<CourtyardParams>) }, seed));
sets.add("waterCourtyard", (scene, p, seed) => buildCourtyard(scene, { ...WATER_COURTYARD, ...(p as Partial<CourtyardParams>) }, seed));
sets.add("volcano", (scene, p, seed) => {
  const q = p as Partial<VolcanoParams>;
  return buildVolcano(scene, { ...VOLCANO_DEFAULTS, ...q, houses: q.houses === null ? null : { ...VOLCANO_DEFAULTS.houses!, ...q.houses } }, seed);
});
