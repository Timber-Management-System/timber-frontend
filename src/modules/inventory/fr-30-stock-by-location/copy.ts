import type { AddStockErrorKey } from './schemas/addStock';
import type { ReleaseErrorKey } from './schemas/release';
import type { ReserveErrorKey } from './schemas/reserve';
import type { ItemType } from './types';
import type { StockStatusKey } from './utils';

/**
 * All text on the FR-30 screen, in English.
 * Team rule: text goes through i18n (`t()` with keys in src/i18n/messages). This file keeps the strings in one place
 * so they can be moved there in one step.
 */
export const copy = {
  home: 'Home',
  kicker: 'Inventory',
  close: 'Close',
  cancel: 'Cancel',
  optional: '(optional)',
  itemType: { raw_log: 'Raw log', wip: 'Work-in-progress', finished: 'Finished timber' } satisfies Record<
    ItemType,
    string
  >,
  stockStatus: {
    inProcess: 'In process',
    outOfStock: 'Out of stock',
    reserved: 'Reserved',
    lowStock: 'Low stock',
    partReserved: 'Part reserved',
    available: 'Available',
  } satisfies Record<StockStatusKey, string>,

  page: {
    title: 'Stock by location',
    subtitle: 'Stock by species, grade, size and storage location.',
    exportCsv: 'Export CSV',
    addStock: 'Add stock',
    tabs: { all: 'All stock', raw_log: 'Raw logs', wip: 'Work-in-progress', finished: 'Finished timber' },
    stats: {
      logs: 'Raw logs in yard',
      logsUnit: 'logs',
      logsFoot: 'Each log traced to tree and permit',
      finished: 'Finished timber',
      finishedFoot: 'By species, grade and size',
      reserved: 'Reserved stock',
      reservedFoot: 'Held for confirmed sales orders',
      low: 'Low-stock items',
      lowFoot: 'Below the alert level',
      item: 'item',
      items: 'items',
    },
    searchLabel: 'Search stock',
    searchPlaceholder: 'Search code, species, size…',
    allSpecies: 'All species',
    allGrades: 'All grades',
    allLocations: 'All locations',
    species: 'Species',
    grade: 'Grade',
    location: 'Storage location',
    tableLabel: 'Stock register',
    cols: {
      code: 'Item code',
      type: 'Type',
      species: 'Species',
      grade: 'Grade',
      size: 'Size',
      location: 'Location',
      onHand: 'On hand (m³)',
      available: 'Available (m³)',
      status: 'Status',
      actions: 'Actions',
    },
    view: 'View',
    edit: 'Edit',
    reserve: 'Reserve',
    release: 'Release',
    noneAvailable: 'Nothing left to reserve',
    empty: 'No stock matches these filters.',
    footCount: (shown: number, total: number) => `${shown} of ${total} stock lines`,
    sampleData: 'Sample data',
    csvName: 'stock-by-location.csv',
    csvHeader: [
      'Item code',
      'Type',
      'Species',
      'Grade',
      'Size',
      'Location',
      'On hand (m3)',
      'Reserved (m3)',
      'Available (m3)',
      'Status',
    ],
  },

  detail: {
    sectionStock: 'Stock line',
    onHand: 'On hand',
    reserved: 'Reserved',
    available: 'Available',
    reservations: 'Reservations',
    noReservations: 'Nothing reserved.',
    noReference: 'No reference',
  },

  form: {
    sectionDetails: 'Stock details',
    sectionQuantity: 'Quantity and location',
    stockType: 'Stock type',
    stage: 'Stage',
    code: 'Item code',
    codeHint: 'Leave blank to use the next code.',
    codeLocked: 'The code stays the same when a line moves to the next stage.',
    species: 'Species',
    speciesPlaceholder: 'e.g. Teak',
    selectGrade: 'Select grade…',
    grade: 'Grade',
    size: 'Size (mm)',
    sizePlaceholder: '50×150×3000',
    length: 'Log length (m)',
    qty: 'Quantity (m³)',
    location: 'Storage location',
    locationPlaceholder: 'e.g. Yard A',
    low: 'Low-stock alert level (m³)',
  },

  addStock: {
    title: 'Add stock',
    description: 'Create a new stock line: a log, work-in-progress timber or finished timber.',
    submit: 'Add to inventory',
    added: (code: string, qty: string, loc: string) => `${code} added: ${qty} m³ at ${loc}.`,
  },

  editStock: {
    title: (type: string, code: string) => `Edit ${type.toLowerCase()} ${code}`,
    description: 'Change the details. To move this line to the next stage, pick it under Stage.',
    stageHint: 'Raw log → work-in-progress → finished timber.',
    submit: 'Save changes',
    saved: (code: string) => `${code} updated.`,
    moved: (code: string, stage: string) => `${code} is now ${stage}.`,
  },

  reserve: {
    title: (code: string) => `Reserve ${code}`,
    description: 'Hold finished timber for a sales order so it can\u2019t be sold to someone else.',
    available: (qty: string) => `${qty} m³ is available to reserve.`,
    qty: 'Quantity to reserve (m³)',
    reference: 'Sales order reference',
    referencePlaceholder: 'SO-118',
    submit: 'Reserve',
    done: (code: string, qty: string) => `${qty} m³ of ${code} reserved.`,
  },

  release: {
    title: (code: string) => `Release ${code}`,
    description: 'Free reserved timber so it can be sold again.',
    reservation: 'Reservation',
    qty: 'Quantity to release (m³)',
    submit: 'Release',
    option: (reference: string, qty: string) => `${reference} · ${qty} m³`,
    done: (code: string, qty: string) => `${qty} m³ of ${code} released.`,
  },

  errors: {
    codeExists: '{code} already exists. Item codes must be unique.',
    chooseSpecies: 'Enter the species.',
    chooseLocation: 'Enter the storage location.',
    qtyPositive: 'Enter a quantity greater than 0.',
    lengthPositive: 'Enter the log length in metres.',
    chooseGrade: 'Choose a grade.',
    sizeRequired: 'Enter the size, e.g. 50×150×3000.',
    notNegative: 'Cannot be negative.',
    exceedsAvailable: 'Only {available} m³ is available to reserve.',
    chooseReservation: 'Choose a reservation.',
    exceedsReserved: 'Only {reserved} m³ is reserved in this reservation.',
  } satisfies Record<AddStockErrorKey | ReserveErrorKey | ReleaseErrorKey, string>,
};
