-- T&M Jewels: queue a transactional email whenever order cashback
-- successfully transitions from pending to credited.
-- Safe to run more than once.

CREATE TABLE IF NOT EXISTS public.cashback_email_outbox (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  order_cashback_id uuid NOT NULL UNIQUE
    REFERENCES public.order_cashback(id) ON DELETE CASCADE,
  order_id uuid NOT NULL REFERENCES public.orders(id) ON DELETE CASCADE,
  customer_id uuid NOT NULL REFERENCES public.customers(id) ON DELETE CASCADE,
  status text NOT NULL DEFAULT 'pending'
    CHECK (status IN ('pending', 'processing', 'sent', 'failed')),
  attempts integer NOT NULL DEFAULT 0,
  last_error text,
  provider_response jsonb,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  sent_at timestamptz
);

CREATE INDEX IF NOT EXISTS cashback_email_outbox_pending_idx
  ON public.cashback_email_outbox (created_at)
  WHERE status IN ('pending', 'failed');

ALTER TABLE public.cashback_email_outbox ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON TABLE public.cashback_email_outbox FROM PUBLIC, anon, authenticated;
GRANT SELECT, INSERT, UPDATE, DELETE ON TABLE public.cashback_email_outbox TO service_role;

CREATE OR REPLACE FUNCTION public.enqueue_cashback_credited_email()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
BEGIN
  IF OLD.status IS DISTINCT FROM 'credited'
     AND NEW.status = 'credited'
     AND COALESCE(NEW.credited_amount_paise, 0) > 0
     AND NEW.order_id IS NOT NULL
     AND NEW.customer_id IS NOT NULL
  THEN
    INSERT INTO public.cashback_email_outbox (
      order_cashback_id,
      order_id,
      customer_id
    )
    VALUES (
      NEW.id,
      NEW.order_id,
      NEW.customer_id
    )
    ON CONFLICT (order_cashback_id) DO NOTHING;
  END IF;

  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS trg_enqueue_cashback_credited_email
  ON public.order_cashback;

CREATE TRIGGER trg_enqueue_cashback_credited_email
AFTER UPDATE OF status ON public.order_cashback
FOR EACH ROW
EXECUTE FUNCTION public.enqueue_cashback_credited_email();

REVOKE ALL ON FUNCTION public.enqueue_cashback_credited_email() FROM PUBLIC, anon, authenticated, service_role;
GRANT EXECUTE ON FUNCTION public.enqueue_cashback_credited_email() TO postgres;
