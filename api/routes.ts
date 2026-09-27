import { pipe, withDb, withErrors } from './middleware';

import * as healthController from './controllers/health_controller';
import * as databasesController from './controllers/databases_controller';
import * as feedsController from './controllers/feeds_controller';
import * as routesController from './controllers/routes_controller';
import * as stopsController from './controllers/stops_controller';
import * as tripsController from './controllers/trips_controller';
import * as agenciesController from './controllers/agencies_controller';
import * as shapesController from './controllers/shapes_controller';
import * as vehiclesController from './controllers/vehicles_controller';
import * as serviceAlertsController from './controllers/service_alerts_controller';

export const routes = {
    // --- Health ---
    '/health': { GET: pipe(healthController.health, withErrors) },

    // --- Database versions ---
    '/api/databases':                   { GET: pipe(databasesController.list,             withErrors) },
    '/api/databases/:version/download': { GET: pipe(databasesController.download,         withErrors) },

    // --- Feeds ---
    '/api/feeds':                       { GET: pipe(feedsController.listFeeds,            withDb, withErrors) },

    // --- Agencies ---
    '/api/agencies':                    { GET: pipe(agenciesController.listAgencies,      withDb, withErrors) },
    '/api/agencies/:id':                { GET: pipe(agenciesController.getAgency,         withDb, withErrors) },

    // --- Routes ---
    '/api/routes':                      { GET: pipe(routesController.listRoutes,          withDb, withErrors) },
    '/api/routes/:id':                  { GET: pipe(routesController.getRoute,            withDb, withErrors) },

    // --- Stops ---
    '/api/stops':                       { GET: pipe(stopsController.listStops,            withDb, withErrors) },
    '/api/stops/nearby':                { GET: pipe(stopsController.getNearbyStops,       withDb, withErrors) },
    '/api/stops/:id/departures':        { GET: pipe(stopsController.getStopDepartures,    withDb, withErrors) },
    '/api/stops/:id/stop_times':        { GET: pipe(stopsController.getStopStopTimes,     withDb, withErrors) },
    '/api/stops/:id':                   { GET: pipe(stopsController.getStop,              withDb, withErrors) },

    // --- Trips ---
    '/api/trips':                       { GET: pipe(tripsController.listTrips,            withDb, withErrors) },
    '/api/trips/:id/realtime':          { GET: pipe(tripsController.getTripRealtime,      withDb, withErrors) },
    '/api/trips/:id/stop_times':        { GET: pipe(tripsController.getTripStopTimes,     withDb, withErrors) },
    '/api/trips/:id/shape':             { GET: pipe(tripsController.getTripShape,         withDb, withErrors) },
    '/api/trips/:id':                   { GET: pipe(tripsController.getTrip,              withDb, withErrors) },

    // --- Shapes ---
    '/api/shapes/:id':                  { GET: pipe(shapesController.getShape,            withDb, withErrors) },

    // --- Vehicles (RT) ---
    '/api/vehicles':                         { GET: pipe(vehiclesController.listVehicles,         withDb, withErrors) },
    '/api/vehicles/stream':                  { GET: pipe(vehiclesController.streamVehicles,       withDb, withErrors) },
    '/api/vehicles/:id/positions':           { GET: pipe(vehiclesController.getVehiclePositions,  withDb, withErrors) },
    '/api/vehicles/:id':                     { GET: pipe(vehiclesController.getVehicle,           withDb, withErrors) },

    // --- Service Alerts (RT) ---
    '/api/service-alerts/history':           { GET: pipe(serviceAlertsController.listServiceAlertsHistory, withDb, withErrors) },
    '/api/service-alerts':                   { GET: pipe(serviceAlertsController.listServiceAlerts,        withDb, withErrors) },
} as const;
