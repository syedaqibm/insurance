/**
 * Panel/component pairs commonly billed together improperly ("unbundling").
 * A component billed on the same date as its parent panel is usually
 * already included in the panel price. Seed list — extend from NCCI edits.
 */
export const BUNDLE_PAIRS: { panel: string; component: string; label: string }[] = [
  { panel: '80053', component: '82947', label: 'Glucose is included in the comprehensive metabolic panel' },
  { panel: '80053', component: '84132', label: 'Potassium is included in the comprehensive metabolic panel' },
  { panel: '80053', component: '82565', label: 'Creatinine is included in the comprehensive metabolic panel' },
  { panel: '80061', component: '82465', label: 'Total cholesterol is included in the lipid panel' },
  { panel: '80061', component: '84478', label: 'Triglycerides are included in the lipid panel' },
  { panel: '85025', component: '85014', label: 'Hematocrit is included in the CBC' },
  { panel: '85025', component: '85018', label: 'Hemoglobin is included in the CBC' },
];
