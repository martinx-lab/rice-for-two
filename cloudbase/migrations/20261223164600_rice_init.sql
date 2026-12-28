CREATE TABLE public.rice_docs(id text PRIMARY KEY, data jsonb NOT NULL, day text GENERATED ALWAYS AS (data->>'day') STORED);
CREATE INDEX rice_docs_day_idx ON public.rice_docs(day);
CREATE TABLE public.rice_revision(id integer PRIMARY KEY CHECK (id=1), rev bigint NOT NULL);
INSERT INTO public.rice_revision VALUES (1,0);
ALTER TABLE public.rice_docs ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.rice_revision ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON public.rice_docs,public.rice_revision FROM PUBLIC,anon,authenticated;
GRANT SELECT,INSERT,UPDATE,DELETE ON public.rice_docs,public.rice_revision TO service_role;
CREATE POLICY rice_server_docs ON public.rice_docs FOR ALL TO service_role USING (true) WITH CHECK (true);
CREATE POLICY rice_server_revision ON public.rice_revision FOR ALL TO service_role USING (true) WITH CHECK (true);
CREATE FUNCTION public.rice_commit(expected bigint, changes jsonb) RETURNS boolean LANGUAGE plpgsql SECURITY INVOKER SET search_path = public,pg_temp AS $rice$
DECLARE entry record;
BEGIN
 UPDATE public.rice_revision SET rev=rev+1 WHERE id=1 AND rev=expected;
 IF NOT FOUND THEN RETURN false; END IF;
 FOR entry IN SELECT key,value FROM jsonb_each(changes) LOOP
  IF entry.value='null'::jsonb THEN DELETE FROM public.rice_docs WHERE id=entry.key;
  ELSE INSERT INTO public.rice_docs(id,data) VALUES(entry.key,entry.value) ON CONFLICT(id) DO UPDATE SET data=EXCLUDED.data;
  END IF;
 END LOOP;
 RETURN true;
END;
$rice$;
REVOKE ALL ON FUNCTION public.rice_commit(bigint,jsonb) FROM PUBLIC,anon,authenticated;
GRANT EXECUTE ON FUNCTION public.rice_commit(bigint,jsonb) TO service_role;
