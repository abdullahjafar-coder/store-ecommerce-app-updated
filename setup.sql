create table profiles(id uuid primary key references auth.users on delete cascade, email text,
 role text not null default 'user',
 approved boolean not null default true,  -- use false if every signup needs admin approval
 banned_until timestamptz);
create table products(id bigint generated always as identity primary key,
 owner uuid not null default auth.uid() references auth.users on delete cascade,
 name text not null, cost numeric not null check(cost>=0), price numeric not null check(price>=0), stock int not null check(stock>=0));
create table sales(id bigint generated always as identity primary key,
 owner uuid not null references auth.users on delete cascade, name text, qty int, total numeric, profit numeric, method text,
 created_at timestamptz default now());
create function new_user() returns trigger language plpgsql security definer set search_path=public as
$$ begin insert into profiles(id,email) values(new.id,new.email); return new; end $$;
create trigger on_signup after insert on auth.users for each row execute function new_user();
create function is_admin() returns boolean language sql security definer set search_path=public as
$$ select exists(select 1 from profiles where id=auth.uid() and role='admin') $$;
create function is_active() returns boolean language sql security definer set search_path=public as
$$ select exists(select 1 from profiles where id=auth.uid() and approved and (banned_until is null or banned_until<now())) $$;
alter table profiles enable row level security;
alter table products enable row level security;
alter table sales enable row level security;
create policy p_read on profiles for select using(id=auth.uid() or is_admin());
create policy p_edit on profiles for update using(is_admin() and id<>auth.uid());
create policy prod on products for all using(owner=auth.uid() and is_active()) with check(owner=auth.uid() and is_active());
create policy s_read on sales for select using(owner=auth.uid() and is_active());
create function sell(pid bigint, n int, pay text) returns void language plpgsql security definer set search_path=public as
$$ declare p products; begin
 if not is_active() or n is null or n<1 then raise exception 'Not allowed'; end if;
 update products set stock=stock-n where id=pid and owner=auth.uid() and stock>=n returning * into p;
 if not found then raise exception 'Not enough stock'; end if;
 insert into sales(owner,name,qty,total,profit,method) values(auth.uid(),p.name,n,p.price*n,(p.price-p.cost)*n,pay);
end $$;
create function admin_delete(uid uuid) returns void language plpgsql security definer set search_path=public as
$$ begin
 if not is_admin() or uid=auth.uid() then raise exception 'Not allowed'; end if;
 delete from auth.users where id=uid;
end $$;
