const legacyProject = 'canteen-581c0';

/** @param {string | undefined} project @param {string | undefined} stagingProject */
export function isStagingCheckout(project, stagingProject, emulator = false) {
  return emulator ? project === 'demo-daeda-v2' : Boolean(
    project && !project.startsWith('demo-') && project !== legacyProject && project === stagingProject,
  );
}
