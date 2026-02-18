import { Routes } from '@angular/router';
import { authRoutes } from './routes.example';

// Re-export the example authRoutes as `routes` so main.example.ts can import it
export const routes: Routes = authRoutes;

export default routes;
