/* ==================== STATE ==================== */
// Shared mutable state — module scope, accessible via imports
export const state = {
  map: null,
  layers: {},
  geojsonCache: {},
  rainfallData: { main: [], demo: [], all: [] },
  tesPoints: [],
  selectedTes: null,
  permukimanRoute: [],
  choroplethLayer: null,
  serviceAreaLayer: null,
  routingControl: null,
  rainfallChart: null
};// test
