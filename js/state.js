/* ==================== STATE ==================== */
// Shared mutable state — module scope, accessible via imports
export const state = {
  map: null,
  layers: {},
  geojsonCache: {},
  rainfallData: { main: [], demo: [], all: [] },
  tesPoints: [],
  tesBase: [],
  tesEdits: { added: [], moved: {}, deleted: [] },
  tesEditMode: null,
  tesHidden: false,
  selectedTes: null,
  permukimanRoute: [],
  choroplethLayer: null,
  serviceAreaLayer: null,
  routingControl: null,
  rainfallChart: null
};