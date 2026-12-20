export const cloudStagingProject = 'daeda-v2-staging';

/** @param {string | undefined} project @param {string | undefined} stagingProject */
export function isStagingCheckout(project, stagingProject, emulator = false) {
  return emulator ? project === 'demo-daeda-v2' :
    project === cloudStagingProject && stagingProject === cloudStagingProject;
}
