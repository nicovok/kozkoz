import { pipe, withDb, withErrors, withAuth } from './middleware';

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
    // --- Health (public) ---
    '/health': { GET: pipe(healthController.health, withErrors) },

    // --- Database versions ---
    '/api/databases':                   { GET: pipe(databasesController.list,             withAuth, withErrors) },
    '/api/databases/:version/download': { GET: pipe(databasesController.download,         withAuth, withErrors) },

    // --- Feeds ---
    '/api/feeds':                       { GET: pipe(feedsController.listFeeds,            withAuth, withDb, withErrors) },

    // --- Agencies ---
    '/api/agencies':                    { GET: pipe(agenciesController.listAgencies,      withAuth, withDb, withErrors) },
    '/api/agencies/:id':                { GET: pipe(agenciesController.getAgency,         withAuth, withDb, withErrors) },

    // --- Routes ---
    '/api/routes':                      { GET: pipe(routesController.listRoutes,          withAuth, withDb, withErrors) },
    '/api/routes/:id/trips':            { GET: pipe(routesController.getRouteTrips,       withAuth, withDb, withErrors) },
    '/api/routes/:id':                  { GET: pipe(routesController.getRoute,            withAuth, withDb, withErrors) },

    // --- Stops ---
    '/api/stops':                       { GET: pipe(stopsController.listStops,            withAuth, withDb, withErrors) },
    '/api/stops/nearby':                { GET: pipe(stopsController.getNearbyStops,       withAuth, withDb, withErrors) },
    '/api/stops/:id/departures':        { GET: pipe(stopsController.getStopDepartures,    withAuth, withDb, withErrors) },
    '/api/stops/:id/stop_times':        { GET: pipe(stopsController.getStopStopTimes,     withAuth, withDb, withErrors) },
    '/api/stops/:id':                   { GET: pipe(stopsController.getStop,              withAuth, withDb, withErrors) },

    // --- Trips ---
    '/api/trips':                       { GET: pipe(tripsController.listTrips,            withAuth, withDb, withErrors) },
    '/api/trips/:id/stop_times':        { GET: pipe(tripsController.getTripStopTimes,     withAuth, withDb, withErrors) },
    '/api/trips/:id/shape':             { GET: pipe(tripsController.getTripShape,         withAuth, withDb, withErrors) },
    '/api/trips/:id':                   { GET: pipe(tripsController.getTrip,              withAuth, withDb, withErrors) },

    // --- Shapes ---
    '/api/shapes/:id':                  { GET: pipe(shapesController.getShape,            withAuth, withDb, withErrors) },

    // --- Vehicles (RT) ---
    '/api/vehicles':                    { GET: pipe(vehiclesController.listVehicles,        withAuth, withDb, withErrors) },
    '/api/vehicles/stream':             { GET: pipe(vehiclesController.streamVehicles,      withAuth, withDb, withErrors) },
    '/api/vehicles/:id/positions':      { GET: pipe(vehiclesController.getVehiclePositions, withAuth, withDb, withErrors) },
    '/api/vehicles/:id':                { GET: pipe(vehiclesController.getVehicle,          withAuth, withDb, withErrors) },

    // --- Service Alerts (RT) ---
    '/api/service-alerts/history':      { GET: pipe(serviceAlertsController.listServiceAlertsHistory, withAuth, withDb, withErrors) },
    '/api/service-alerts':              { GET: pipe(serviceAlertsController.listServiceAlerts,        withAuth, withDb, withErrors) },
} as const;
