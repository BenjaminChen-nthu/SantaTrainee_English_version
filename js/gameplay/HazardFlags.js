// HazardFlags.js - 1:1 port of src/gameplay/HazardFlags.hpp

export const HazardKind = Object.freeze({
  PineTree: 'PineTree',
  SnowBird: 'SnowBird',
  DivingCrow: 'DivingCrow',
  TelescopeBeam: 'TelescopeBeam',
  Antenna: 'Antenna',
  SkyLantern: 'SkyLantern',
  IcicleCliff: 'IcicleCliff',
  Snowball: 'Snowball',
  FogCrow: 'FogCrow',
  BlimpWarning: 'BlimpWarning',
  BlimpActive: 'BlimpActive',
  ParadeSerpent: 'ParadeSerpent',
  ScissorGate: 'ScissorGate',
  DiscoRicochet: 'DiscoRicochet',
});

export function getHazardFlags(kind) {
  switch (kind) {
    case HazardKind.SnowBird:
    case HazardKind.SkyLantern:
    case HazardKind.Snowball:
    case HazardKind.FogCrow:
    case HazardKind.ParadeSerpent:
      return {
        destructibleByCarol: true,
        blockedByBell: true,
        hasBuiltInWarning: false,
        nonLethalControl: false,
      };

    case HazardKind.DivingCrow:
    case HazardKind.BlimpWarning:
    case HazardKind.BlimpActive:
    case HazardKind.DiscoRicochet:
      return {
        destructibleByCarol: true,
        blockedByBell: true,
        hasBuiltInWarning: true,
        nonLethalControl: false,
      };

    case HazardKind.ScissorGate:
      return {
        destructibleByCarol: false,
        blockedByBell: true,
        hasBuiltInWarning: true,
        nonLethalControl: false,
      };

    case HazardKind.PineTree:
    case HazardKind.TelescopeBeam:
    case HazardKind.Antenna:
    case HazardKind.IcicleCliff:
    default:
      return {
        destructibleByCarol: false,
        blockedByBell: true,
        hasBuiltInWarning: false,
        nonLethalControl: false,
      };
  }
}
