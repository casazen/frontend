import { useEffect, useRef } from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { UserPlus } from 'lucide-react';
import { useLoginHandoff } from '@/hooks/use-login-handoff';
import { useAuth } from '@/hooks/use-auth';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Spinner } from '@/components/ui/spinner';
import { captureSignupAttribution } from '@/lib/signup-attribution';
import { trackSeoEvent } from '@/lib/seo-events';

/** Auth0 Universal Login parameter that opens the signup screen instead of the login one. */
const SIGNUP_SCREEN = { screen_hint: 'signup' } as const;

/**
 * `/signup` (SE-03, A8-03): the entry point of the CTA of the public pages. It stores the attribution of the visit
 * (UTM parameters, comune, landing page, referrer host) and opens the Auth0 signup screen right away: one click on the
 * CTA, no intermediate login page. An account already signed in goes to its area. The button is the way back in when
 * the visitor returns here (browser Back) or the redirect did not start.
 */
export function SignupPage() {
  const { t } = useTranslation();
  const navigate = useNavigate();
  const { pathname, search } = useLocation();
  const { isLoading, isAuthenticated } = useAuth();
  const { start, busy, status } = useLoginHandoff();
  const started = useRef(false);
  const signupCounted = useRef(false);

  useEffect(() => {
    if (new URLSearchParams(search).get('role') === 'supplier') return;
    const attribution = captureSignupAttribution({ pathname, search, origin: window.location.origin });
    if (attribution.comune && !signupCounted.current) {
      signupCounted.current = true;
      trackSeoEvent('signup_start', attribution.comune);
    }
  }, [pathname, search]);

  useEffect(() => {
    if (isLoading || started.current) return;
    started.current = true;
    if (new URLSearchParams(search).get('role') === 'supplier') {
      navigate('/register', { replace: true });
      return;
    }
    if (isAuthenticated) {
      navigate('/', { replace: true });
      return;
    }
    start({ authorizationParams: SIGNUP_SCREEN });
  }, [isLoading, isAuthenticated, start, navigate, search]);

  return (
    <div
      className="flex min-h-screen items-center justify-center bg-muted/40 px-4"
      data-testid="signup-page"
    >
      <Card className="w-full max-w-md">
        <CardHeader className="text-center">
          <div className="mx-auto mb-2 flex size-10 items-center justify-center text-muted-foreground">
            <UserPlus aria-hidden="true" className="h-8 w-8" />
          </div>
          <CardTitle className="text-2xl">{t('signup.title')}</CardTitle>
          <CardDescription role={status === 'failed' || status === 'delayed' ? 'alert' : 'status'}>
            {t(status === 'failed' || status === 'delayed' ? 'login.handoffFailed' : 'signup.redirecting')}
          </CardDescription>
        </CardHeader>
        <CardContent className="flex flex-col items-center gap-4">
          {isLoading || busy ? <Spinner size="lg" /> : (
            <Button
              className="w-full"
              size="lg"
              onClick={() => start({ authorizationParams: SIGNUP_SCREEN })}
              data-testid="signup-continue"
            >
              {t('signup.continue')}
            </Button>
          )}
          {!isLoading && !busy && <Link to="/login" className="inline-flex min-h-11 items-center text-sm font-medium underline">{t('startFlow.signIn')}</Link>}
        </CardContent>
      </Card>
    </div>
  );
}
