-- ============================================================
-- Perfumora — Supabase Database Schema (v2)
-- Run this once in your Supabase project:
-- Project Dashboard -> SQL Editor -> New Query -> paste this -> Run
--
-- If you already ran the v1 schema, this file is safe to re-run —
-- it only creates what's missing (IF NOT EXISTS) and adds the new
-- products / profiles / discount_codes tables + admin policies.
-- ============================================================

-- ---------- PROFILES (adds an admin flag to each user) ----------
create table if not exists profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  full_name text,
  is_admin boolean not null default false,
  created_at timestamptz not null default now()
);

alter table profiles enable row level security;

drop policy if exists "Users can view their own profile" on profiles;
create policy "Users can view their own profile"
  on profiles for select
  using (auth.uid() = id);

drop policy if exists "Users can update their own profile" on profiles;
create policy "Users can update their own profile"
  on profiles for update
  using (auth.uid() = id);

-- Auto-create a profile row whenever someone signs up
create or replace function handle_new_user()
returns trigger as $$
begin
  insert into public.profiles (id, full_name)
  values (new.id, new.raw_user_meta_data->>'full_name')
  on conflict (id) do nothing;
  return new;
end;
$$ language plpgsql security definer;

drop trigger if exists on_auth_user_created on auth.users;
create trigger on_auth_user_created
  after insert on auth.users
  for each row execute function handle_new_user();

-- Helper used inside RLS policies to check "is the current user an admin?"
create or replace function is_admin()
returns boolean as $$
  select coalesce(
    (select is_admin from profiles where id = auth.uid()),
    false
  );
$$ language sql security definer stable;

-- ---------- PRODUCTS ----------
create table if not exists products (
  id text primary key,
  name text not null,
  category text not null,
  price numeric(12,2) not null,
  old_price numeric(12,2),
  image text not null,
  description text not null default '',
  active boolean not null default true,
  created_at timestamptz not null default now()
);

alter table products enable row level security;

drop policy if exists "Anyone can view active products" on products;
create policy "Anyone can view active products"
  on products for select
  using (active = true or is_admin());

drop policy if exists "Admins can insert products" on products;
create policy "Admins can insert products"
  on products for insert
  with check (is_admin());

drop policy if exists "Admins can update products" on products;
create policy "Admins can update products"
  on products for update
  using (is_admin());

drop policy if exists "Admins can delete products" on products;
create policy "Admins can delete products"
  on products for delete
  using (is_admin());

-- ---------- DISCOUNT CODES ----------
create table if not exists discount_codes (
  code text primary key,
  percent_off numeric(5,2) not null check (percent_off > 0 and percent_off <= 100),
  active boolean not null default true,
  expires_at timestamptz,
  created_at timestamptz not null default now()
);

alter table discount_codes enable row level security;

drop policy if exists "Anyone can check an active discount code" on discount_codes;
create policy "Anyone can check an active discount code"
  on discount_codes for select
  using (active = true or is_admin());

drop policy if exists "Admins can manage discount codes" on discount_codes;
create policy "Admins can manage discount codes"
  on discount_codes for all
  using (is_admin())
  with check (is_admin());

-- ---------- ORDERS / ORDER_ITEMS ----------
create table if not exists orders (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  customer_name text not null,
  customer_phone text not null,
  customer_address text not null,
  subtotal numeric(12,2) not null default 0,
  discount_code text,
  discount_amount numeric(12,2) not null default 0,
  shipping_fee numeric(12,2) not null default 0,
  total_amount numeric(12,2) not null,
  currency text not null default 'PKR',
  payment_method text not null check (payment_method in ('jazzcash', 'easypaisa')),
  payment_ref text,
  status text not null default 'pending' check (status in ('pending', 'paid', 'failed')),
  raw_gateway_response jsonb,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

-- If upgrading from v1, add the new columns that may not exist yet
alter table orders add column if not exists subtotal numeric(12,2) not null default 0;
alter table orders add column if not exists discount_code text;
alter table orders add column if not exists discount_amount numeric(12,2) not null default 0;
alter table orders add column if not exists shipping_fee numeric(12,2) not null default 0;

create table if not exists order_items (
  id uuid primary key default gen_random_uuid(),
  order_id uuid not null references orders(id) on delete cascade,
  product_id text not null,
  name text not null,
  price numeric(12,2) not null,
  qty integer not null check (qty > 0)
);

alter table orders enable row level security;
alter table order_items enable row level security;

drop policy if exists "Users can view their own orders" on orders;
create policy "Users can view their own orders"
  on orders for select
  using (auth.uid() = user_id or is_admin());

drop policy if exists "Users can view items of their own orders" on order_items;
create policy "Users can view items of their own orders"
  on order_items for select
  using (
    exists (
      select 1 from orders
      where orders.id = order_items.order_id
      and (orders.user_id = auth.uid() or is_admin())
    )
  );

-- Orders/order_items are only ever written by the server (service_role
-- key inside /api functions), which bypasses RLS automatically — so no
-- insert/update policy is defined for regular users on purpose. This
-- means a browser can never fake a "paid" order or its price.

create index if not exists idx_orders_user_id on orders(user_id);
create index if not exists idx_order_items_order_id on order_items(order_id);

-- ---------- SEED PRODUCTS ----------
-- Safe to re-run: inserts are skipped if the id already exists.
insert into products (id, name, category, price, old_price, image, description) values
  ('noir-secret', 'Noir Secret', 'Woody', 6900, 8500, 'images/noir-secret.jpg', 'A deep, mysterious blend of dark amber, oud and black pepper. Long-lasting and bold — made for the evening.'),
  ('ocean-bloom', 'Ocean Bloom', 'Fresh', 5900, null, 'images/ocean-bloom.jpeg', 'Crisp sea-salt and white florals with a hint of citrus. Light, clean and perfect for daily wear.'),
  ('mystery-mist', 'Mystery Mist', 'Oriental', 7200, 8900, 'images/mystery-mist.jpg', 'Smoky incense wrapped in soft vanilla and musk — an oriental fragrance that lingers beautifully.'),
  ('universal-scent', 'Universal Scent', 'Unisex', 6500, null, 'images/universal-scent.webp', 'A balanced unisex signature scent — sandalwood, bergamot and a touch of sweetness.'),
  ('jasmin-noir', 'Jasmin Noir', 'Floral', 6200, 7500, 'images/jasmin-noir.png', 'Rich jasmine petals layered over dark musk. Elegant, feminine and unforgettable.'),
  ('daisy-black', 'Daisy Black', 'Floral', 5800, null, 'images/daisy-black.png', 'A playful floral bouquet with a bold black-bottle attitude. Sweet, fun and long wearing.'),
  ('black-elegance', 'Black Elegance', 'Woody', 8200, 9500, 'images/black-elegance.png', 'Our signature luxury blend — leather, cedarwood and a whisper of spice for a powerful presence.'),
  ('rose-luxe', 'Rose Luxe', 'Floral', 6700, null, 'images/rose-luxe.png', 'Bulgarian rose at its finest, softened with warm amber and a delicate powdery finish.'),
  ('vintage-reserve', 'Vintage Reserve', 'Classic', 5400, 6200, 'images/vintage-fogg.webp', 'A nostalgic classic fragrance — warm spices and soft woods reminiscent of timeless elegance.'),
  ('amber-love', 'Amber Love', 'Oriental', 7500, null, 'images/amber-love.jpg', 'Golden amber and warm vanilla wrapped together for a cozy, romantic evening scent.'),
  ('citrus-splash', 'Citrus Splash', 'Fresh', 4900, 5900, 'images/water-splash.jpg', 'Zesty grapefruit and lemon peel over a clean musk base. Perfect for hot summer days.'),
  ('velvet-orchid', 'Velvet Orchid', 'Floral', 7900, 8900, 'images/pexels-1.jpg', 'Exotic orchid petals with a creamy sandalwood drydown — soft, luxurious and feminine.'),
  ('golden-hour', 'Golden Hour', 'Oriental', 8600, null, 'images/pexels-2.jpg', 'Warm honey, saffron and amber captured in one bottle — inspired by sunset in the desert.'),
  ('midnight-rain', 'Midnight Rain', 'Woody', 7300, 8200, 'images/pexels-3.jpg', 'Cool rain-soaked woods with a hint of dark spice — mysterious and grounding.'),
  ('crystal-aura', 'Crystal Aura', 'Fresh', 5200, null, 'images/pexels-4.jpg', 'Sparkling aquatic notes with white musk — clean, sheer, and effortlessly modern.'),
  ('desert-rose', 'Desert Rose', 'Floral', 6100, 7000, 'images/pexels-5.jpg', 'Rose petals dried under desert sun, blended with warm spice and soft leather.'),
  ('starlight-noir', 'Starlight Noir', 'Oriental', 9200, null, 'images/pexels-6.jpg', 'A statement fragrance — dark vanilla, oud, and a shimmer of citrus at the top.'),
  ('emerald-forest', 'Emerald Forest', 'Woody', 6800, 7600, 'images/pexels-7.jpg', 'Green fig leaves and cedarwood transport you straight into a quiet forest.'),
  ('sunlit-amber', 'Sunlit Amber', 'Oriental', 7100, null, 'images/stock-4.jpeg', 'A radiant blend of amber resin and citrus blossom — warm yet uplifting.'),
  ('pure-elegance', 'Pure Elegance', 'Classic', 5600, 6400, 'images/stock-5.jpeg', 'A timeless powdery floral with soft musk — simple, elegant, unforgettable.'),
  ('royal-oud', 'Royal Oud', 'Woody', 9800, 11500, 'images/warm-colors-1.png', 'Rich Cambodian oud paired with rose and saffron — our most luxurious fragrance.'),
  ('sweet-vanilla', 'Sweet Vanilla Dreams', 'Oriental', 5300, null, 'images/warm-colors-2.png', 'Comforting vanilla bean with a touch of caramel and warm musk.'),
  ('blush-petals', 'Blush Petals', 'Floral', 5700, 6500, 'images/warm-colors-3.png', 'Delicate peony and cherry blossom for a soft, romantic everyday scent.')
on conflict (id) do nothing;
