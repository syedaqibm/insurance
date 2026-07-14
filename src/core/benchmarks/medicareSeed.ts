/**
 * Approximate national Medicare rates, minor units (cents), for common codes.
 * Source: CMS physician/clinical-lab fee schedules (rounded). Replace with a
 * generated table from real CMS data before public launch.
 */
export const MEDICARE_SEED: Record<string, number> = {
  '99213': 9200, // office visit, established, level 3
  '99214': 13000, // office visit, established, level 4
  '99283': 8700, // ER visit, level 3
  '99285': 25000, // ER visit, level 5
  '85025': 1100, // complete blood count (CBC), automated
  '80053': 1450, // comprehensive metabolic panel
  '80061': 1900, // lipid panel
  '81001': 400, // urinalysis, automated with microscopy
  '82947': 550, // glucose, quantitative
  '84443': 2300, // TSH
  '71046': 3100, // chest x-ray, 2 views
  '72148': 24000, // MRI lumbar spine w/o contrast
  '70450': 12000, // CT head w/o contrast
  '76700': 12500, // ultrasound, abdominal, complete
  '93000': 1700, // ECG with interpretation
  '90471': 2600, // immunization administration
  'J1200': 300, // diphenhydramine injection (Benadryl)
  'A0428': 27000, // ambulance, BLS non-emergency
};
