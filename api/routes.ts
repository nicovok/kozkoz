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
    '/api/feeds':                       { GET: pipe(feedsController.listFeeds,            withDb, withAuth, withErrors) },

    // --- Agencies ---
    '/api/agencies':                    { GET: pipe(agenciesController.listAgencies,      withDb, withAuth, withErrors) },
    '/api/agencies/:id':                { GET: pipe(agenciesController.getAgency,         withDb, withAuth, withErrors) },

    // --- Routes ---
    '/api/routes':                      { GET: pipe(routesController.listRoutes,          withDb, withAuth, withErrors) },
    '/api/routes/:id/trips':            { GET: pipe(routesController.getRouteTrips,       withDb, withAuth, withErrors) },
    '/api/routes/:id':                  { GET: pipe(routesController.getRoute,            withDb, withAuth, withErrors) },

    // --- Stops ---
    '/api/stops':                       { GET: pipe(stopsController.listStops,            withDb, withAuth, withErrors) },
    '/api/stops/nearby':                { GET: pipe(stopsController.getNearbyStops,       withDb, withAuth, withErrors) },
    '/api/stops/:id/departures':        { GET: pipe(stopsController.getStopDepartures,    withDb, withAuth, withErrors) },
    '/api/stops/:id/stop_times':        { GET: pipe(stopsController.getStopStopTimes,     withDb, withAuth, withErrors) },
    '/api/stops/:id':                   { GET: pipe(stopsController.getStop,              withDb, withAuth, withErrors) },

    // --- Trips ---
    '/api/trips':                       { GET: pipe(tripsController.listTrips,            withDb, withAuth, withErrors) },
    '/api/trips/:id/stop_times':        { GET: pipe(tripsController.getTripStopTimes,     withDb, withAuth, withErrors) },
    '/api/trips/:id/shape':             { GET: pipe(tripsController.getTripShape,         withDb, withAuth, withErrors) },
    '/api/trips/:id':                   { GET: pipe(tripsController.getTrip,              withDb, withAuth, withErrors) },

    // --- Shapes ---
    '/api/shapes/:id':                  { GET: pipe(shapesController.getShape,            withDb, withAuth, withErrors) },

    // --- Vehicles (RT) ---
    '/api/vehicles':                    { GET: pipe(vehiclesController.listVehicles,        withDb, withAuth, withErrors) },
    '/api/vehicles/stream':             { GET: pipe(vehiclesController.streamVehicles,      withDb, withAuth, withErrors) },
    '/api/vehicles/:id/positions':      { GET: pipe(vehiclesController.getVehiclePositions, withDb, withAuth, withErrors) },
    '/api/vehicles/:id':                { GET: pipe(vehiclesController.getVehicle,          withDb, withAuth, withErrors) },

    // --- Service Alerts (RT) ---
    '/api/service-alerts/history':      { GET: pipe(serviceAlertsController.listServiceAlertsHistory, withDb, withAuth, withErrors) },
    '/api/service-alerts':              { GET: pipe(serviceAlertsController.listServiceAlerts,        withDb, withAuth, withErrors) },
} as const;
