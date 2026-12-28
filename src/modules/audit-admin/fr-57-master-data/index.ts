/**
 * FR-57 Master data: public exports. Pages in src/app import only from here; other modules read
 * master data through these exports and never write it.
 */
export { MasterDataHubPage } from './components/MasterDataHubPage';
export { SpeciesListPage } from './components/SpeciesListPage';
export { SpeciesDetailPage } from './components/SpeciesDetailPage';
export { VolumeSettingsPage } from './components/VolumeSettingsPage';
export { LocationsPage } from './components/LocationsPage';
export { TaxRatesPage } from './components/TaxRatesPage';

// Read-only access for other modules (e.g. FR-12 for the protected species check, FR-52 for filters).
export { listSpecies, getSpecies } from './api/species.api';
export type { Species } from './types/species.types';
// The company's volume method, units and bark basis (BR-13), for screens that measure logs.
export { getVolumeSettings } from './api/volume-settings.api';
export type { VolumeSettings } from './types/volume-settings.types';
