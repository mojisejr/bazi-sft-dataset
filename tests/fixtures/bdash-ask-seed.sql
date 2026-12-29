-- Made-up data for tests/bdash-ask-tools-pg.test.ts, which runs it in a database it creates itself.
-- CANARY marks what must never leave a tool: names, ids, phones, emails and text a member typed.
SELECT setseed(0.4242); SET timezone='Asia/Bangkok';
CREATE TABLE "user"(user_id varchar(36) primary key,name text,account_name text,tel text,email text,create_at varchar(255),dob varchar(255),gender varchar(255));
CREATE TABLE v2_payment(id uuid primary key default gen_random_uuid(),user_id text,package_code text,tier_code text,amount_satang int,discount_satang int default 0,code_id text,expire text,method text,gateway text default 'beam',status text,failure_code text,created_at timestamptz);
CREATE TABLE member_payment(user_id text primary key,plan_code text,package_code text,start_at text,expire_at text);
CREATE TABLE payment_package(package_code text,description text,amount float8,expire text,tier_code text,is_active bool);
CREATE TABLE discount_code(id text primary key,code text,kind text,value int,applies_to text[],starts_at timestamptz,ends_at timestamptz,status text,used_count int);
CREATE TABLE discount_redemption(code_id text,user_id text,payment_id uuid,discount_satang int,redeemed_at timestamptz);
CREATE TABLE payment_quote(id uuid default gen_random_uuid(),user_id text,package_code text,created_at timestamptz);
CREATE TABLE bazi_ledger_txn(anon_id text,qi_delta int,reason text,created_at timestamptz);
CREATE TABLE bazi_mission_progress(anon_id text,updated_at timestamptz); CREATE TABLE bazi_qi_claim(anon_id text,created_at timestamptz);
CREATE TABLE share_snapshot(user_id text,created_at timestamptz); CREATE TABLE bazi_manifest_checkin(anon_id text,created_at timestamptz);
CREATE TABLE activity_coupon(id uuid primary key default gen_random_uuid(),code text,reward_kind text,starts_at timestamptz,ends_at timestamptz,status text,used_count int);
CREATE TABLE activity_coupon_redemption(coupon_id uuid,anon_id text,redeemed_at timestamptz);
CREATE TABLE bazi_wallet(anon_id text primary key,qi int);
CREATE TABLE mate_ai_chat_meta(anon_id text,persona text,topic_id text,timeframe text,created_at timestamptz);
CREATE TABLE bazi_consent(anon_id text,kind text,version text,accepted bool,created_at timestamptz);
CREATE TABLE ai_question_log(subject text,question text,source text,persona text,topic_id text,label text,created_at timestamptz);
CREATE TABLE ebook_funnel_event(id bigserial,at timestamptz,env text,subscriber_id text,step text,value text);
CREATE TABLE ebook_order(id bigserial,created_at timestamptz,env text,subscriber_id text,status text,amount numeric(12,2),slip_at timestamptz,delivered_at timestamptz);
CREATE TABLE friend_report(reporter_id text,reported_member_id text,reason text,created_at timestamptz); CREATE TABLE friend_block(user_id text,member_id text);
CREATE TABLE friend_share(user_id text,member_id text,accepted bool,decided_at timestamptz);
CREATE TABLE user_matching(user_id text,friend_id text,matching_type text,create_at text); CREATE TABLE bazi_referral_redemption(referrer_anon_id text,referee_anon_id text,created_at timestamptz);
CREATE TABLE push_subscription(user_id text,created_at timestamptz); CREATE TABLE member_notification(user_id text,kind text,title text,body text,created_at timestamptz);
CREATE TABLE louise_hay_usage(anon_id text,model text,classify_in_tokens int,gen_in_tokens int,classify_out_tokens int,gen_out_tokens int,used_own_key bool default false,created_at timestamptz);
DO $$ DECLARE t text; BEGIN FOREACH t IN ARRAY ARRAY['open_webui','reading_topic','divine_cards','oracle_cards','fortune_sage','phone_reading','honeycomb','manifest_insights','what_if','almanac','man_vs_day','reaction_chamber','pair_rephrase','reading_draft'] LOOP EXECUTE format('CREATE TABLE %I(provider text default ''gemini'',model text default ''gemini-3-flash'',in_tokens int,out_tokens int,label text,anon_id text,used_own_key bool default false,created_at timestamptz)',t||'_usage'); END LOOP; END $$;
-- made-up members. CANARY strings stand for the private things that must never leave
INSERT INTO "user" SELECT 'uid-CANARY-'||i,'CANARYNAME'||i,NULL,'0899CANARY'||i,'canary'||i||'@CANARY.test',to_char(ts,'YYYY-MM-DD HH24:MI:SS'),
 to_char(date '1960-01-01'+(12000+random()*5500)::int,'YYYY-MM-DD'),(array['FEMALE','FEMALE','FEMALE','MALE',NULL])[1+floor(random()*5)::int]
 FROM (SELECT i, timestamp '2026-09-15'+ (power(random(),0.8)*105||' days')::interval - ((random()*0.0)||' days')::interval ts FROM generate_series(1,900)i)x WHERE ts<'2026-12-29 11:00';
INSERT INTO payment_package VALUES('V2_PRO_YEARLY','Pro รายปี',1590,'1Y','PRO',true),('V2_PRO_MONTHLY','Pro รายเดือน',199,'1M','PRO',true),('V2_PLUS_YEARLY','Plus รายปี',790,'1Y','PLUS',true),('V2_PLUS_MONTHLY','Plus รายเดือน',99,'1M','PLUS',true),('QI_60','ชี่ 90',59,'','QI',true),('QI_200','ชี่ 300',179,'','QI',true);
INSERT INTO discount_code VALUES('d1','NEWYEAR20','PERCENT',20,'{V2_PLUS_YEARLY}','2026-12-20 00:00+07','2027-01-10 23:59+07','ACTIVE',0),('d2','OCTPRO','PERCENT',30,'{V2_PRO_MONTHLY}','2026-10-01 00:00+07','2026-10-31 23:59+07','EXPIRED',0);
INSERT INTO v2_payment(user_id,package_code,tier_code,amount_satang,expire,method,status,failure_code,created_at)
 SELECT u.user_id,p.package_code,p.tier_code,(p.amount*100)::int,p.expire,CASE WHEN random()<.8 THEN 'promptpay' ELSE 'card' END,s.st,CASE s.st WHEN 'EXPIRED' THEN 'gateway_expired' WHEN 'REJECT' THEN 'payment_rejected' END,ts
 FROM (SELECT *,u.create_at::timestamp + (random()*random()*70||' days')::interval ts, random() r, random() r2 FROM "user" u, generate_series(1,2) WHERE random()<0.22) u
 JOIN LATERAL (SELECT * FROM payment_package ORDER BY package_code OFFSET floor(u.r*6)::int LIMIT 1)p ON true
 CROSS JOIN LATERAL (SELECT CASE WHEN u.r2<.62 THEN 'APPROVED' WHEN u.r2<.9 THEN 'EXPIRED' WHEN u.r2<.98 THEN 'REJECT' ELSE 'PENDING' END st)s WHERE ts<'2026-12-29 11:00';
UPDATE v2_payment SET code_id='d1',discount_satang=15800,amount_satang=63200 WHERE package_code='V2_PLUS_YEARLY' AND created_at>='2026-12-20';
UPDATE v2_payment SET code_id='d2',discount_satang=5970,amount_satang=13930 WHERE package_code='V2_PRO_MONTHLY' AND created_at BETWEEN '2026-10-01' AND '2026-10-31' AND random()<.6;
INSERT INTO discount_redemption SELECT code_id,user_id,id,discount_satang,created_at FROM v2_payment WHERE code_id IS NOT NULL AND status='APPROVED';
INSERT INTO member_payment SELECT DISTINCT ON(user_id) user_id,tier_code,package_code,created_at::date::text,(created_at::date+CASE expire WHEN '1Y' THEN 365 ELSE 30 END)::text FROM v2_payment WHERE status='APPROVED' AND tier_code<>'QI' ORDER BY user_id,created_at DESC;
CREATE TEMP TABLE act AS SELECT u.user_id uid, (d::date + time '07:00' + random()*interval '15 hours')::timestamptz ts FROM "user" u, generate_series(u.create_at::date::timestamp,'2026-12-28','1 day')d WHERE random() < 0.30/(1+(d::date-u.create_at::date)*0.12) AND d::date>=u.create_at::date;
INSERT INTO bazi_ledger_txn SELECT uid,(array[5,10,-10,-10])[1+floor(random()*4)::int],(array['qi:earn:daily','mission:day','qi:spend:chat','qi:spend:card'])[1+floor(random()*4)::int],ts FROM act;
UPDATE bazi_ledger_txn SET reason=CASE WHEN qi_delta<0 THEN 'qi:spend:chat' ELSE 'qi:earn:daily' END;
INSERT INTO bazi_ledger_txn SELECT user_id,CASE package_code WHEN 'QI_60' THEN 90 ELSE 300 END,'qi:buy:'||package_code,created_at FROM v2_payment WHERE tier_code='QI' AND status='APPROVED';
INSERT INTO bazi_wallet SELECT user_id,(random()*120)::int FROM "user";
INSERT INTO mate_ai_chat_meta SELECT uid,'mu',(array['love_partner','love_partner','love_partner','career_potential','career_potential','wealth_and_investment','wealth_and_investment','health','chit_chat','off_topic'])[1+floor(random()*10)::int],(array['today','this_month','this_year'])[1+floor(random()*3)::int],ts FROM act WHERE random()<.5;
INSERT INTO open_webui_usage(in_tokens,out_tokens,label,anon_id,created_at) SELECT 9000,900,l,anon_id,created_at FROM mate_ai_chat_meta,(VALUES('triage'),('reply'))v(l);
INSERT INTO oracle_cards_usage(in_tokens,out_tokens,anon_id,created_at) SELECT 3000,700,uid,ts FROM act WHERE random()<.3;
INSERT INTO divine_cards_usage(in_tokens,out_tokens,anon_id,created_at) SELECT 3000,700,uid,ts FROM act WHERE random()<.12;
INSERT INTO phone_reading_usage(in_tokens,out_tokens,anon_id,created_at) SELECT 3000,900,uid,ts FROM act WHERE random()<.03;
INSERT INTO almanac_usage(in_tokens,out_tokens,anon_id,created_at) SELECT 2000,500,uid,ts FROM act WHERE random()<.08;
INSERT INTO ai_question_log SELECT 's','CANARYQUESTION จะเลิกกับแฟนไหม','chat','mu','love_partner',NULL,ts FROM act LIMIT 50;
INSERT INTO ebook_funnel_event(at,env,subscriber_id,step) SELECT ts,'production','CANARYSUB'||i,st FROM (SELECT i,timestamptz '2026-11-10'+random()*interval '48 days' ts FROM generate_series(1,400)i)x,LATERAL(VALUES('start',1.0),('sample',.6),('buy',.35))v(st,p) WHERE ((i*37)%100)/100.0<p;
INSERT INTO ebook_order(created_at,env,subscriber_id,status,amount,slip_at,delivered_at) SELECT at+interval '10 min','production',subscriber_id,CASE WHEN random()<.9 THEN 'paid' ELSE 'rejected' END,95,at+interval '9 min',at+interval '11 min' FROM ebook_funnel_event WHERE step='buy' AND random()<.55;
INSERT INTO friend_report SELECT 'uid-CANARY-'||(1+i%7),'uid-CANARY-'||(20+i%4),'CANARYREASON',timestamptz '2026-12-10'+i*interval '1 day' FROM generate_series(1,9)i;
INSERT INTO user_matching SELECT uid,'x','LOVE',to_char(ts,'YYYY-MM-DD HH24:MI:SS') FROM act WHERE random()<.07;
INSERT INTO friend_share SELECT DISTINCT ON(uid) uid,'uid-CANARY-1',random()<.7,ts FROM act WHERE random()<.04;
INSERT INTO bazi_referral_redemption SELECT 'uid-CANARY-'||(1+i%30),'uid-CANARY-'||(100+i),timestamptz '2026-11-01'+i*interval '18 hours' FROM generate_series(1,60)i;
INSERT INTO push_subscription SELECT user_id,create_at::timestamptz FROM "user" WHERE random()<.12;
INSERT INTO member_notification SELECT user_id,k,'t','CANARYBODY',d+interval '10 hours' FROM push_subscription,(VALUES('good_day'),('plan_expiry'))v(k),generate_series(timestamptz '2026-12-15','2026-12-28','1 day')d WHERE random()<.15 AND created_at<d;
