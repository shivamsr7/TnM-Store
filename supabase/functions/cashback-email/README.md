# T&M Jewels — Cashback credited email

This package adds a transactional email when an `order_cashback` row changes from `pending` to `credited`.

## Files

- `01_cashback_email_outbox.sql` — creates a private, idempotent email outbox and an `AFTER UPDATE` trigger. The trigger only queues an email after a positive cashback credit is committed.
- `index.ts` — Supabase Edge Function source. Deploy it as `process-cashback-credited-emails`.

## Deployment

1. Run `01_cashback_email_outbox.sql` in the Supabase SQL Editor.
2. Create `supabase/functions/process-cashback-credited-emails/index.ts` and paste in `index.ts`.
3. Deploy the function:

   ```bash
   supabase functions deploy process-cashback-credited-emails --no-verify-jwt
   ```

4. Ensure the Edge Function secrets are configured:
   - `SUPABASE_URL`
   - `SUPABASE_SERVICE_ROLE_KEY`
   - `RESEND_API_KEY`

5. Configure a scheduled invocation of this Edge Function using your existing scheduler/cron setup, every 1–5 minutes. The request must include both headers:
   - `apikey: <SUPABASE_SERVICE_ROLE_KEY>`
   - `Authorization: Bearer <SUPABASE_SERVICE_ROLE_KEY>`
   - Method: `POST`
   - Body: `{}`

   The function drains up to 50 queued emails per invocation. Pending/failed rows are retried (up to 10 attempts). The Resend request uses a stable idempotency key per cashback record to protect against duplicate sends if a worker retries after a network interruption.

## Important behaviour

- Email is queued by the database trigger only when cashback transitions to `credited` and `credited_amount_paise > 0`.
- The email is sent to `orders.customer_email`, using the existing sender identity `T&M Jewels <orders@tnmonline.in>`.
- It includes the order number, credited amount, and wallet balance when the linked wallet transaction is available.
- The queue is private: no `anon` or `authenticated` table access is granted.
- This does not change cashback calculation, wallet crediting, expiry, or the existing order-status emails.
- This does not itself schedule or run `process_order_cashback_credits()`. Your current cashback processor must first credit the cashback. The scheduled email worker then sends the queued email on its next run.

## Test

1. Use a non-production/test order with a valid `orders.customer_email`.
2. Process its due cashback using the existing server-side processor.
3. Confirm the `order_cashback` row becomes `credited` and a row appears in `cashback_email_outbox`.
4. Invoke `process-cashback-credited-emails` once with the service-role headers.
5. Confirm the outbox row is `sent` and the recipient receives the email.

Do not manually insert an outbox row for a real customer just to test email delivery.
