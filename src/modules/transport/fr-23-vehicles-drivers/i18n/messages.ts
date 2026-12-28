'use client';

import { useCallback } from 'react';

import type { Locale } from '@/i18n/config';
import { useLocale, useT } from '@/web-requirements/wr-08-multi-language';

type Dictionary = Record<string, string>;

const EN: Dictionary = {
  'fr23.breadcrumb.transport': 'Transport',
  'fr23.breadcrumb.fleet': 'Fleet & Driver Management',
  'fr23.title': 'Vehicle & Driver Management',
  'fr23.description':
    'Manage timber fleet vehicles, driver licences, 30-day compliance expiries, preventive maintenance, and trip fuel costs.',

  'fr23.actions.addDriver': 'Add Driver',
  'fr23.actions.registerVehicle': 'Register Vehicle',
  'fr23.actions.logFuelMaint': 'Log Fuel / Maintenance',
  'fr23.actions.logFuel': 'Log Fuel',
  'fr23.actions.logMaint': 'Log Maintenance',
  'fr23.actions.exportCsv': 'Export CSV',
  'fr23.actions.viewDetails': 'View Details',
  'fr23.actions.service': 'Service',
  'fr23.actions.editRenew': 'Edit / Renew',
  'fr23.actions.renewUpdate': 'Renew / Update',
  'fr23.actions.uploadRenewal': 'Upload Renewal',
  'fr23.actions.viewReceipt': 'View Receipt',
  'fr23.actions.viewInvoice': 'View Invoice',
  'fr23.actions.viewAllLogs': 'View All Logs',

  'fr23.kpi.totalVehicles': 'Total Fleet Vehicles',
  'fr23.kpi.totalVehiclesSub': '{active} active · {workshop} in maintenance',
  'fr23.kpi.registeredDrivers': 'Registered Drivers',
  'fr23.kpi.registeredDriversSub': '{onDuty} on duty · {standby} standby',
  'fr23.kpi.expiringLicences': 'Expiring Licences',
  'fr23.kpi.expiringLicencesSub': 'within next 30 days',
  'fr23.kpi.monthlySpend': 'Monthly Fuel & Maintenance',
  'fr23.kpi.monthlySpendSub': 'Fuel: {fuel} · Maint: {maint}',

  'fr23.tabs.vehicles': 'Vehicles',
  'fr23.tabs.drivers': 'Drivers',
  'fr23.tabs.maintenance': 'Maintenance & Service Logs',
  'fr23.tabs.fuel': 'Fuel Cost Records',

  'fr23.filter.vehiclesPlaceholder': 'Filter vehicles by reg no, driver, depot…',
  'fr23.filter.driversPlaceholder': 'Filter drivers or licence no…',
  'fr23.filter.logsPlaceholder': 'Filter by vehicle, trip ref, workshop…',
  'fr23.filter.allStatuses': 'All Statuses',
  'fr23.filter.allTypes': 'All Types',
  'fr23.filter.allVehicles': 'All Vehicles',
  'fr23.filter.emptyVehicles': 'No vehicles match the selected filters.',
  'fr23.filter.emptyDrivers': 'No drivers match the selected filters.',
  'fr23.filter.emptyLogs': 'No records match the selected filters.',

  'fr23.vehicleType.HEAVY_TIMBER_LORRY': 'Heavy Timber Lorry',
  'fr23.vehicleType.FLATBED_TRUCK': 'Flatbed Truck',
  'fr23.vehicleType.TRACTOR_TRAILER': 'Tractor Trailer',
  'fr23.vehicleType.CRANE_LOADER_TRUCK': 'Crane Loader Truck',

  'fr23.vehicleStatus.ACTIVE': 'Active (Operational)',
  'fr23.vehicleStatus.IN_WORKSHOP': 'In Workshop',
  'fr23.vehicleStatus.STANDBY': 'Standby',

  'fr23.licenceClass.HEAVY_CE': 'Heavy (C, CE)',
  'fr23.licenceClass.HEAVY_C': 'Heavy (C)',
  'fr23.licenceClass.LIGHT_B': 'Light (B)',

  'fr23.dutyStatus.ON_DUTY': 'On Duty',
  'fr23.dutyStatus.STANDBY': 'Standby',
  'fr23.dutyStatus.ON_LEAVE': 'On Leave',

  'fr23.serviceType.SCHEDULED_SERVICE': 'Scheduled Preventive Service',
  'fr23.serviceType.BRAKE_SUSPENSION': 'Brake & Suspension Overhaul',
  'fr23.serviceType.TYRE_REPLACEMENT': 'Heavy Tyre Replacement',
  'fr23.serviceType.TRANSMISSION_OIL': 'Transmission & Oil Service',
  'fr23.serviceType.CRANE_HYDRAULIC': 'Crane / Hydraulic Inspection',
  'fr23.serviceType.EMERGENCY_REPAIR': 'Emergency Workshop Repair',

  'fr23.compliance.VALID': 'Valid',
  'fr23.compliance.EXPIRING_SOON': 'Expiring in {days}d',
  'fr23.compliance.EXPIRED': 'Expired ({days}d ago)',
  'fr23.compliance.EXPIRED_TODAY': 'Expires today',

  'fr23.col.regNo': 'Vehicle Reg No',
  'fr23.col.typeCapacity': 'Vehicle Type & Capacity',
  'fr23.col.assignedDriver': 'Assigned Driver',
  'fr23.col.revInsExpiry': 'Revenue & Insurance Expiry',
  'fr23.col.serviceDue': 'Last Service & Next Due',
  'fr23.col.fuelMonth': 'Total Fuel Cost (Month)',
  'fr23.col.actions': 'Actions',
  'fr23.col.unassigned': 'Unassigned (Standby)',
  'fr23.col.serviceDueKm': '{current} km / Due {due} km',
  'fr23.col.serviceOverdue': 'Service overdue',
  'fr23.col.serviceApproaching': 'Service due soon',

  'fr23.drivers.sectionTitle': 'Registered Drivers & Licence Status',
  'fr23.drivers.sectionSub': '{count} total drivers active in fleet',
  'fr23.drivers.col.idName': 'Driver ID & Name',
  'fr23.drivers.col.licence': 'Licence No & Class',
  'fr23.drivers.col.expiry': 'Licence Expiry Date',
  'fr23.drivers.col.vehicle': 'Assigned Vehicle',
  'fr23.drivers.col.status': 'Status',
  'fr23.drivers.showing': 'Showing {from}–{to} of {total} drivers',
  'fr23.drivers.rowsPerPage': 'Rows per page:',
  'fr23.drivers.availablePool': 'Available pool',

  'fr23.recentFuel.title': 'Recent Fuel & Trip Cost Log',
  'fr23.recentFuel.col.date': 'Date',
  'fr23.recentFuel.col.vehicle': 'Vehicle',
  'fr23.recentFuel.col.tripRef': 'Trip Ref',
  'fr23.recentFuel.col.liters': 'Liters',
  'fr23.recentFuel.col.cost': 'Cost (Rs.)',

  'fr23.alerts.title': 'Licence & Insurance Expiry Alerts ({count} Active)',
  'fr23.alerts.priority': 'PRIORITY',
  'fr23.alerts.empty': 'All vehicle and driver licences are valid beyond 30 days.',
  'fr23.alerts.vehicleTitle': 'Vehicle {regNo}',
  'fr23.alerts.vehicleRevSub': 'Revenue licence expires in {days} days ({depot})',
  'fr23.alerts.vehicleRevExpired': 'Revenue licence expired {days} days ago ({depot})',
  'fr23.alerts.vehicleInsSub': 'Insurance expires in {days} days ({depot})',
  'fr23.alerts.vehicleInsExpired': 'Insurance expired {days} days ago ({depot})',
  'fr23.alerts.driverTitle': 'Driver {name} ({licence})',
  'fr23.alerts.driverSub': 'Heavy Vehicle Driving Licence expires in {days} days',
  'fr23.alerts.driverExpired': 'Driving Licence expired {days} days ago',

  'fr23.expense.title': 'Recent Vehicle Maintenance & Fuel Expense Logs',
  'fr23.expense.subtitle': 'Audit records linked to transport journeys and routine upkeep',
  'fr23.expense.col.date': 'Date',
  'fr23.expense.col.vehicleDriver': 'Vehicle & Driver',
  'fr23.expense.col.category': 'Category',
  'fr23.expense.col.details': 'Details & Reference',
  'fr23.expense.col.cost': 'Cost (Rs.)',
  'fr23.expense.col.status': 'Status',
  'fr23.expense.cat.FUEL': 'FUEL',
  'fr23.expense.cat.SERVICE': 'SERVICE',
  'fr23.expense.verified': 'Verified',

  'fr23.maint.col.type': 'Service Type',
  'fr23.maint.col.odometer': 'Odometer & Next Due',
  'fr23.maint.col.invoice': 'Workshop / Invoice',
  'fr23.maint.col.cost': 'Service Cost',

  'fr23.fuel.col.odometer': 'Odometer',
  'fr23.fuel.col.unitPrice': 'Unit Price',
  'fr23.fuel.col.efficiency': 'Efficiency',
  'fr23.fuel.col.station': 'Station / Receipt',

  'fr23.modal.vehicle.eyebrow': 'Fleet Registry',
  'fr23.modal.vehicle.createTitle': 'Register New Fleet Vehicle',
  'fr23.modal.vehicle.editTitle': 'Edit Vehicle & Compliance - {regNo}',
  'fr23.modal.vehicle.desc': 'Enter vehicle specifications, compliance expiry dates, and assign a registered driver.',
  'fr23.modal.vehicle.regNo': 'Vehicle Registration No',
  'fr23.modal.vehicle.regNoPlaceholder': 'e.g. WP LK-4521',
  'fr23.modal.vehicle.type': 'Vehicle Type',
  'fr23.modal.vehicle.capacity': 'Max Load Capacity',
  'fr23.modal.vehicle.capacityPlaceholder': 'e.g. 15 Tons',
  'fr23.modal.vehicle.driver': 'Assigned Driver',
  'fr23.modal.vehicle.revExpiry': 'Revenue Licence Expiry',
  'fr23.modal.vehicle.insExpiry': 'Insurance Expiry Date',
  'fr23.modal.vehicle.odometer': 'Current Odometer (km)',
  'fr23.modal.vehicle.nextService': 'Next Service Due (km)',
  'fr23.modal.vehicle.status': 'Operational Status',
  'fr23.modal.vehicle.depot': 'Base Depot / Yard',
  'fr23.modal.vehicle.alertNote':
    'Automated compliance reminders will alert 30 days prior to revenue licence or insurance expiry.',
  'fr23.modal.vehicle.expiryWarn':
    'Warning: One or more compliance dates are expired or within the 30-day alert window.',
  'fr23.modal.vehicle.submit': 'Save Vehicle',

  'fr23.modal.driver.eyebrow': 'Driver Registry',
  'fr23.modal.driver.createTitle': 'Add New Fleet Driver',
  'fr23.modal.driver.editTitle': 'Edit Driver & Licence Renewal - {code}',
  'fr23.modal.driver.desc': 'Register driver credentials, heavy vehicle licence validity, and vehicle assignment.',
  'fr23.modal.driver.fullName': 'Driver Full Name',
  'fr23.modal.driver.fullNamePlaceholder': 'e.g. S. Silva',
  'fr23.modal.driver.nic': 'NIC / Employee ID',
  'fr23.modal.driver.nicPlaceholder': 'e.g. EMP-1042 / 892411205V',
  'fr23.modal.driver.licenceNo': 'Driving Licence No',
  'fr23.modal.driver.licenceNoPlaceholder': 'e.g. DL-88412',
  'fr23.modal.driver.licenceClass': 'Licence Class',
  'fr23.modal.driver.licenceExpiry': 'Licence Expiry Date',
  'fr23.modal.driver.vehicle': 'Assigned Vehicle',
  'fr23.modal.driver.phone': 'Contact Number',
  'fr23.modal.driver.phonePlaceholder': 'e.g. +94 77 412 8890',
  'fr23.modal.driver.dutyStatus': 'Duty Status',
  'fr23.modal.driver.expiryWarn':
    'Driver licence is expired or expiring within 30 days. Renew licence date before dispatch.',
  'fr23.modal.driver.submit': 'Save Driver',

  'fr23.modal.cost.eyebrow': 'Fleet Expenses',
  'fr23.modal.cost.title': 'Log Trip Fuel & Maintenance Cost',
  'fr23.modal.cost.desc': 'Record trip fuel refuelling slip or workshop service expense.',
  'fr23.modal.cost.tabFuel': 'Fuel Entry',
  'fr23.modal.cost.tabMaint': 'Maintenance Entry',
  'fr23.modal.cost.selectVehicle': 'Select Vehicle',
  'fr23.modal.cost.tripRef': 'Linked Trip Reference',
  'fr23.modal.cost.noTrip': 'No trip (depot refuelling)',
  'fr23.modal.cost.date': 'Date',
  'fr23.modal.cost.odometer': 'Current Odometer (km)',
  'fr23.modal.cost.liters': 'Fuel Quantity (Liters)',
  'fr23.modal.cost.fuelCost': 'Total Fuel Cost (Rs.)',
  'fr23.modal.cost.stationNotes': 'Receipt / Station Notes',
  'fr23.modal.cost.stationPlaceholder': 'Ceypetco Filling Station - Receipt #4412',
  'fr23.modal.cost.unitPrice': 'Calculated Unit Price:',
  'fr23.modal.cost.efficiency': 'Trip Efficiency:',
  'fr23.modal.cost.serviceType': 'Service Type',
  'fr23.modal.cost.serviceOdo': 'Odometer at Service (km)',
  'fr23.modal.cost.nextDue': 'Next Service Due (km)',
  'fr23.modal.cost.invoiceNo': 'Workshop / Invoice No',
  'fr23.modal.cost.invoicePlaceholder': 'Authorized Workshop Colombo #INV-4412',
  'fr23.modal.cost.serviceCost': 'Service Cost (Rs.)',
  'fr23.modal.cost.serviceDesc': 'Work Performed / Notes',
  'fr23.modal.cost.serviceDescPlaceholder': 'Scheduled transmission oil, filter & brake inspection',
  'fr23.modal.cost.markActive': 'Mark vehicle back as Active (Operational)',
  'fr23.modal.cost.submit': 'Submit Record',

  'fr23.modal.details.vehicleEyebrow': 'Vehicle Compliance & Profile',
  'fr23.modal.details.receiptEyebrow': 'Verified Expense Record',
  'fr23.modal.details.fuelTitle': 'Fuel Receipt - {regNo}',
  'fr23.modal.details.maintTitle': 'Service Invoice - {regNo}',
  'fr23.modal.details.editVehicle': 'Edit Vehicle',

  'fr23.validation.nonNegative': 'Enter 0 or a positive number.',
  'fr23.validation.odometerBehind': 'Odometer cannot be less than previous reading.',

  'fr23.feedback.vehicleSaved': 'Vehicle {regNo} saved successfully.',
  'fr23.feedback.driverSaved': 'Driver {name} ({code}) saved successfully.',
  'fr23.feedback.fuelLogged': 'Fuel entry ({liters} L · {cost}) logged for {regNo}.',
  'fr23.feedback.maintLogged': 'Maintenance log ({cost}) recorded for {regNo}.',
  'fr23.feedback.renewed': 'Compliance renewal updated for {label}.',
  'fr23.readOnlyNotice':
    'Read-only access: your role can view fleet vehicles, drivers, and expense logs but cannot modify records.',
};

const SI: Dictionary = {
  'fr23.breadcrumb.transport': 'ප්‍රවාහනය',
  'fr23.breadcrumb.fleet': 'වාහන සහ රියදුරු කළමනාකරණය',
  'fr23.title': 'වාහන සහ රියදුරු කළමනාකරණය',
  'fr23.description': 'දැව ප්‍රවාහන වාහන, රියදුරු බලපත්‍ර, දින 30 අලුත් කිරීමේ දැනුම්දීම්, නඩත්තු සහ ඉන්ධන වියදම් කළමනාකරණය කරන්න.',
  'fr23.actions.addDriver': 'රියදුරෙකු එක් කරන්න',
  'fr23.actions.registerVehicle': 'වාහනයක් ලියාපදිංචි කරන්න',
  'fr23.actions.logFuelMaint': 'ඉන්ධන / නඩත්තු සටහන් කරන්න',
  'fr23.tabs.vehicles': 'වාහන',
  'fr23.tabs.drivers': 'රියදුරන්',
  'fr23.tabs.maintenance': 'නඩත්තු සහ සේවා සටහන්',
  'fr23.tabs.fuel': 'ඉන්ධන වියදම් වාර්තා',
};

const TA: Dictionary = {
  'fr23.breadcrumb.transport': 'போக்குவரத்து',
  'fr23.breadcrumb.fleet': 'வாகனம் & ஓட்டுநர் மேலாண்மை',
  'fr23.title': 'வாகனம் மற்றும் ஓட்டுநர் மேலாண்மை',
  'fr23.description':
    'மரப் போக்குவரத்து வாகனங்கள், ஓட்டுநர் உரிமங்கள், 30-நாள் காலாவதி எச்சரிக்கைகள், பராமரிப்பு மற்றும் எரிபொருள் செலவுகளை நிர்வகிக்கவும்.',
  'fr23.actions.addDriver': 'ஓட்டுநரைச் சேர்',
  'fr23.actions.registerVehicle': 'வாகனத்தைப் பதிவு செய்',
  'fr23.actions.logFuelMaint': 'எரிபொருள் / பராமரிப்பு பதிவிடு',
  'fr23.tabs.vehicles': 'வாகனங்கள்',
  'fr23.tabs.drivers': 'ஓட்டுநர்கள்',
  'fr23.tabs.maintenance': 'பராமரிப்பு & சேவை பதிவுகள்',
  'fr23.tabs.fuel': 'எரிபொருள் செலவு பதிவுகள்',
};

const LOCAL_MESSAGES: Record<Locale, Dictionary> = { en: EN, si: SI, ta: TA };

function formatParams(text: string, params?: Record<string, string | number>): string {
  if (!params) return text;
  return text.replace(/\{(\w+)\}/g, (match, name: string) => (name in params ? String(params[name]) : match));
}

/**
 * Self-contained FR-23 translator using WR-08 active locale with English fallback
 * and delegation for global shared keys (common.*, dashboard.*, validation.*).
 */
export function useFr23T() {
  const locale = useLocale();
  const globalT = useT();

  return useCallback(
    (key: string, params?: Record<string, string | number>): string => {
      if (key.startsWith('fr23.')) {
        const local = LOCAL_MESSAGES[locale]?.[key] ?? EN[key] ?? key;
        return formatParams(local, params);
      }
      return globalT(key, params);
    },
    [locale, globalT],
  );
}
