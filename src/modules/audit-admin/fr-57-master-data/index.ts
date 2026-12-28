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
export { GradesPage } from './components/GradesPage';
export { GradeRulesPage } from './components/GradeRulesPage';
export { ProtectedRegisterPage } from './components/ProtectedRegisterPage';
export { UnitsPage } from './components/UnitsPage';
export { ProductSizesPage } from './components/ProductSizesPage';
export { ReasonCodesPage } from './components/ReasonCodesPage';
export { SpeciesImportPage } from './components/SpeciesImportPage';
export { ChangesPage } from './components/ChangesPage';

// The approved grade limits (BR-07), shown to inspectors on the FR-28 grading screen.
export { getGradeRules } from './api/grades.api';
export { LIMIT_FIELDS, limitText, ruleOf } from './api/grade-rules-format';
export type { GradeRule } from './types/grades.types';

// Read-only access for other modules (e.g. FR-12 for the protected species check, FR-52 for filters).
export { listSpecies, getSpecies } from './api/species.api';
export type { Species } from './types/species.types';
// The company's volume method, units and bark basis (BR-13), for screens that measure logs.
export { getVolumeSettings } from './api/volume-settings.api';
// S-26.7: the read-only explanation of the method, for report screens (FR-51).
export { CalculationMethodDialog } from './components/CalculationMethodDialog';
export type { VolumeSettings } from './types/volume-settings.types';
