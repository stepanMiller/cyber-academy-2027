"""Read-only MCP teaching server, JSON-RPC over stdio. No database credentials."""
import argparse
import json
from pathlib import Path
import sys

DEFAULT = {'schema':'academy.learning/2','weeksCompleted':2,'modulesPassed':0,
           'current':{'week':3,'module':1}, 'diagnostic':{'answered':6,'correct':4}}
TOOL = {'name':'get_progress', 'description':'Учебная сводка из выбранного локального файла',
        'inputSchema':{'type':'object','properties':{},'additionalProperties':False},
        'annotations':{'readOnlyHint':True,'destructiveHint':False,'openWorldHint':False}}


def project(doc):
    if doc.get('schema') != 'academy.learning/2':
        raise ValueError('Ожидается сводка academy.learning/2')
    def number(value, low, high):
        if type(value) is not int or not low <= value <= high:
            raise ValueError('Некорректный счётчик')
        return value
    return {'week':number(doc['current']['week'],1,48),
            'module':number(doc['current']['module'],1,12),
            'completedWeeks':number(doc['weeksCompleted'],0,48),
            'passedModules':number(doc['modulesPassed'],0,12),
            'diagnosticAnswered':number(doc['diagnostic']['answered'],0,6)}


def respond(request, summary):
    if not isinstance(request,dict):
        request={}
    result={'jsonrpc':'2.0','id':request.get('id')}
    def error(code,why):
        return dict(result,error={'code':code,'message':why})
    method=request.get('method')
    if request.get('jsonrpc')!='2.0' or not isinstance(method,str):
        result['id']=None
        return error(-32600,'Invalid request')
    if 'id' not in request:
        return None
    params=request.get('params',{})
    if not isinstance(params,dict):
        return error(-32602,'Invalid params')
    if method=='initialize':
        supported=['2025-11-25','2025-06-18','2025-03-26']
        requested=params.get('protocolVersion')
        value={'protocolVersion':requested if requested in supported else supported[0],
               'capabilities':{'tools':{}},'serverInfo':{'name':'miller-local-lab','version':'1.0.0'}}
    elif method=='ping':
        value={}
    elif method=='tools/list':
        value={'tools':[TOOL]}
    elif method=='tools/call':
        if (params.get('name')!='get_progress' or params.get('arguments',{})!={}
                or set(params)-{'name','arguments','_meta'}):
            return error(-32602,'Unknown tool or invalid arguments')
        value={'structuredContent':summary,'content':[{'type':'text','text':json.dumps(summary)}]}
    else:
        return error(-32601,'Method not found')
    return dict(result,result=value)


def main():
    parser=argparse.ArgumentParser(description=__doc__)
    parser.add_argument('--report',type=Path,help='Локальный файл учебной сводки')
    parser.add_argument('--demo',action='store_true',help='Три демонстрационных запроса и отказ')
    options=parser.parse_args()
    try:
        doc=DEFAULT
        if options.report:
            if not options.report.is_file() or options.report.stat().st_size>4_000_000:
                raise ValueError()
            doc=json.loads(options.report.read_text(encoding='utf-8'))
        summary=project(doc)
    except (KeyError,TypeError,ValueError,AttributeError,OSError):
        parser.error('Нужна сводка academy.learning/2 из раздела «Преподаватель».')
    if options.demo:
        for index,(method,params) in enumerate([
          ('initialize',{}), ('tools/list',{}), ('tools/call',{'name':'get_progress'}),
          ('tools/call',{'name':'get_progress','arguments':{'user_id':'other'}})]):
            print(json.dumps(respond({'jsonrpc':'2.0','method':method,'id':index,'params':params},summary)))
        return
    for line in sys.stdin.buffer:
        try:
            if len(line)>32768:
                raise ValueError()
            reply=respond(json.loads(line),summary)
        except (ValueError,RecursionError):
            reply={'jsonrpc':'2.0','id':None,'error':{'code':-32700,'message':'Invalid JSON'}}
        if reply is not None:
            print(json.dumps(reply,ensure_ascii=True),flush=True)


if __name__=='__main__':
    main()
