CREATE OR REPLACE FUNCTION play(addr inet, candidate text, rid int, guess int, next_secret int)
RETURNS jsonb LANGUAGE plpgsql AS $$
DECLARE
 p players%rowtype;
 r rounds%rowtype;
 msg text := '';
 score int;
 gid bigint;
BEGIN
 SELECT * INTO p FROM players WHERE ip=addr;
 IF NOT FOUND THEN
   INSERT INTO players(ip,name) VALUES(addr,candidate) ON CONFLICT DO NOTHING;
   SELECT * INTO p FROM players WHERE ip=addr;
   IF NOT FOUND THEN RETURN NULL; END IF;
 END IF;
 IF guess IS NOT NULL THEN
   PERFORM id FROM rounds WHERE id=rid FOR UPDATE;
 END IF;
 SELECT * INTO r FROM rounds ORDER BY id DESC LIMIT 1;
 IF guess IS NOT NULL THEN
   IF rid IS DISTINCT FROM r.id THEN msg:='A rodada mudou! Tente de novo.';
   ELSIF EXISTS(SELECT FROM guesses WHERE player=p.id AND round_id=rid AND created>clock_timestamp()-interval '650 milliseconds') THEN
     msg:='Espere um instante e tente novamente.';
   ELSE
     score:=((1000000-abs(guess-r.secret))/10000)*10;
     INSERT INTO guesses(player,round_id,value,points) VALUES(p.id,r.id,guess,score) RETURNING id INTO gid;
     UPDATE players SET best=score,first_best=gid WHERE id=p.id AND (best<score OR first_best IS NULL);
     IF score=1000 THEN
       INSERT INTO rounds(id,secret) VALUES(rid+1,next_secret) RETURNING * INTO r;
       msg:='Acertou! 1.000 pts · Nova rodada!';
     ELSE
       msg:=(CASE WHEN guess<r.secret THEN 'Tente um número maior ↑' ELSE 'Tente um número menor ↓' END)||' · '||score||' pts';
     END IF;
   END IF;
 END IF;
 RETURN jsonb_build_object('name',p.name,'round',r.id,'message',msg,
 'top',coalesce((SELECT jsonb_agg(x) FROM (SELECT name,best FROM players WHERE first_best IS NOT NULL ORDER BY best DESC,first_best LIMIT 10)x),'[]'::jsonb),
 'last',(SELECT value FROM guesses WHERE player=p.id AND round_id=r.id ORDER BY id DESC LIMIT 1))
 || (SELECT jsonb_build_object('tries',count(*),'best',max(points)) FROM guesses WHERE player=p.id AND round_id=r.id);
END $$;
