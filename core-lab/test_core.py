import json
from pathlib import Path
import tempfile
import unittest
from unittest.mock import patch
import core
import experiments as ex
import tutor


class LabTest(unittest.TestCase):
    def setUp(self):
        self.tmp=tempfile.TemporaryDirectory()
        self.addCleanup(self.tmp.cleanup)
        self.lab=core.Lab(Path(self.tmp.name)/'test.sqlite')
        self.addCleanup(self.lab.db.close)

    def test_private_history_and_switch(self):
        with patch('core.http.client.HTTPConnection',side_effect=AssertionError('unexpected network')):
            self.lab.run('/system Коротко')
            self.assertIn('Лес',self.lab.run('Лес'))
            self.lab.run('/model demo-b')
            self.assertIn('Коротко',self.lab.run('Что выше?'))
            self.assertIn('Лес',self.lab.run('/history'))
            self.assertEqual(len(self.lab.context()),5)

    def test_endpoint_contracts_with_stubs(self):
        for name,port,path,result in [
                ('ollama',11434,'/api/chat',{'message':{'content':'Синий','role':'assistant'}}),
                ('llama',8080,'/v1/chat/completions',{'choices':[{'message':{'content':'Синий','role':'assistant'}}]})]:
            with patch('core.http.client.HTTPConnection') as mock:
                transport=mock.return_value
                service=transport.getresponse.return_value
                service.status=200
                service.read.return_value=json.dumps(result).encode()
                self.lab.run('/model '+name+' fixture')
                self.assertEqual(self.lab.run('Запрос'),'Синий')
                mock.assert_called_once_with('127.0.0.1',port,timeout=60)
                self.assertEqual(transport.request.call_args.args[:2],('POST',path))
                payload=json.loads(transport.request.call_args.args[2])
                self.assertFalse(payload['stream'])
                self.assertEqual(payload['messages'][-1],{'role':'user','content':'Запрос'})
                service.status=302
                length=len(self.lab.context())
                with self.assertRaises(RuntimeError):
                    self.lab.run('Сбой')
                self.assertEqual(len(self.lab.context()),length)

    def test_input(self):
        for bad in ['','cloud demo','ollama remote:cloud','llama http://example.invalid','demo-a extra']:
            with self.assertRaises(ValueError):
                core.route(bad)
        for x in ['  ',None,4]:
            with self.assertRaises(ValueError):
                core.message(x)
        self.assertNotIn(chr(27),core.clean('A'+chr(27)+'B'))

    def test_documents(self):
        key=self.lab.remember('Лес зелёный',20)
        self.assertEqual(self.lab.remember('Лес зелёный',21),key)
        self.assertEqual(len(self.lab.find('лес',100)),1)
        self.assertFalse(self.lab.find('лес',86421))
        self.lab.run('/note Маяк синий')
        self.assertIn('[D2]',self.lab.run('/ask маяк'))
        self.lab.run('/forget 2')
        self.assertNotIn('синий',self.lab.run('/history'))
        self.assertFalse(self.lab.find('маяк',100))
        with patch('core.reply',side_effect=AssertionError('empty search called engine')):
            self.assertIn('нет совпадений',self.lab.run('/ask маяк'))

    def test_restore_and_retries(self):
        self.lab.run('Верхняя строка')
        self.lab.run('/job 2027-01-10')
        self.assertIn('Повтор',self.lab.run('/job 2027-01-10'))
        copy=Path(self.tmp.name)/'snapshot.sqlite'
        core.snapshot(self.lab,copy)
        with self.assertRaises(FileExistsError):
            core.snapshot(self.lab,copy)
        other=core.Lab(copy)
        try:
            self.assertEqual(other.context(),self.lab.context())
            self.assertIn('Повтор',other.run('/job 2027-01-10'))
            other.run('Другая строка')
            self.assertNotEqual(other.context(),self.lab.context())
        finally:
            other.db.close()

    def test_rpc(self):
        summary=tutor.project(dict(tutor.DEFAULT,private='NO_EXPORT'))
        call={'jsonrpc':'2.0','id':2,'method':'tools/call','params':{'name':'get_progress'}}
        r=tutor.respond(call,summary)
        self.assertNotIn('NO_EXPORT',json.dumps(r))
        self.assertEqual(r['result']['structuredContent']['week'],3)
        call['params']['arguments']={'user_id':'other'}
        self.assertIn('error',tutor.respond(call,summary))
        call['params']={'name':'write_progress'}
        self.assertIn('error',tutor.respond(call,summary))
        with self.assertRaises(ValueError):
            tutor.project(dict(tutor.DEFAULT,weeksCompleted=999))

    def test_agent(self):
        self.assertIn('нет',self.lab.run('/agent музей'))
        self.lab.run('/note музей до 17')
        self.assertIn('[D1]',self.lab.run('/agent музей'))
        self.assertIn('Бюджет',self.lab.agent('музей',budget=1))
        self.assertIn('вне',self.lab.agent('музей',plan=('find','write')))
        self.assertIn('[D1]',self.lab.run('/agent музей'))

    def test_math(self):
        self.assertEqual(list(ex.descent(2,4,0.25,1))[-1],(1,3,1))
        weights,x=ex.attention([1,0],[[1,1],[1,0]],[2,8],2)
        self.assertEqual(weights,[0.5,0.5])
        self.assertEqual(x,5)
        self.assertEqual(ex.low_rank([2,1],[[1,0],[0,1]],[[1,0]],[[1],[2]]),[4,5])
        self.assertEqual(ex.benchmark([(False,True,False,True,1)])['violations'],1)

if __name__=='__main__':
    unittest.main()
