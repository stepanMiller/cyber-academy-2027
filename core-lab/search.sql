-- W13–16. Run only in a disposable, local PostgreSQL database with pgvector.
-- No real accounts or documents. The owner here is a fixed test parameter.
BEGIN;
CREATE TEMP TABLE demo_notes (
 id integer PRIMARY KEY, owner_name text NOT NULL, label text NOT NULL,
 embedding vector(3) NOT NULL, active boolean NOT NULL DEFAULT true
) ON COMMIT DROP;
INSERT INTO demo_notes VALUES
 (1,'A','Сеть','[1,0,0]',true), (2,'A','Резерв','[0,1,0]',true),
 (3,'B','Чужой документ','[1,0,0]',true), (4,'A','Старая версия','[1,0,0]',false),
 (5,'A','Сетевое хранилище','[1,1,0]',true);

-- Check the eligible set before ranking. Do not rely on a prompt to enforce access.
PREPARE search_demo(text,vector) AS
 SELECT id,label,round((1-(embedding <=> $2))::numeric,3) AS similarity
 FROM demo_notes WHERE owner_name=$1 AND active
 ORDER BY embedding <=> $2, id LIMIT 2;
EXECUTE search_demo('A','[1,0,0]');
EXECUTE search_demo('A','[0,1,0]');
EXECUTE search_demo('C','[1,0,0]');
DEALLOCATE search_demo;
ROLLBACK;
