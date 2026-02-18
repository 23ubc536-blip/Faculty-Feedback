import { Injectable } from '@angular/core';
import { CanActivate, ActivatedRouteSnapshot, RouterStateSnapshot, Router } from '@angular/router';
import { AuthService } from '../services/auth.service';

/**
 * Admin Guard
 * Protects admin routes and ensures only authenticated users with ADMIN role can access
 */
@Injectable({
  providedIn: 'root',
})
export class AdminGuard implements CanActivate {
  constructor(private authService: AuthService, private router: Router) {}

  canActivate(route: ActivatedRouteSnapshot, state: RouterStateSnapshot): boolean {
    const user = this.authService.getUser();

    if (!user) {
      // Not authenticated, redirect to login
      this.router.navigate(['/']);
      return false;
    }

    // Check if user role is ADMIN (case-insensitive)
    const role = user.role?.toUpperCase();
    if (role !== 'ADMIN') {
      // Not admin, redirect to home
      this.router.navigate(['/']);
      return false;
    }

    return true;
  }
}
