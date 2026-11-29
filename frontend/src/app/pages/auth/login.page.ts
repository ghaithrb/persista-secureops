import { Component, inject } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { Router } from '@angular/router';
import { AuthService } from '../../contexts/auth.context';

@Component({
  standalone: true,
  selector: 'secureops-login',
  imports: [FormsModule],
  templateUrl: './login.page.html',
})
export class LoginPage {
  private readonly auth = inject(AuthService);
  private readonly router = inject(Router);
  username = '';
  password = '';
  loading = false;
  error = '';

  submit(): void {
    if (this.loading) return;
    this.error = '';
    this.loading = true;
    this.auth.login(this.username, this.password).subscribe({
      next: () => void this.router.navigate(['/dashboard']),
      error: (error: { error?: { message?: string } }) => {
        this.error = error.error?.message || 'Échec de connexion. Vérifiez vos identifiants.';
        this.loading = false;
      },
    });
  }
}
