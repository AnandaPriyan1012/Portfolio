// The rooms draw their own furnishings and project materials inside the native
// scene. Vantara shares one live video with the accessible project controls.
window.createRoadPlaces = function createRoadPlaces(boards) {
  return Array.from(boards, board => ({
    caseId: board.dataset.case,
    video: board.querySelector('.screening-aperture video')
  }));
};
