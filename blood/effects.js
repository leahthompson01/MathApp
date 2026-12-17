const signature = (params, result = 'Unit') => ({ params, result });

export const effects = new Map(Object.entries({
  Console: {
    log: signature(['String']),
  },
  Random: {
    int: signature(['Int', 'Int'], 'Int'),
  },
  Clock: {
    now: signature([], 'Int'),
  },
  Http: {
    listen: signature(['Int', signature(['Request'], 'Response')], 'Server'),
    port: signature(['Server'], 'Int'),
    method: signature(['Request'], 'String'),
    path: signature(['Request'], 'String'),
    body: signature(['Request'], 'String'),
    response: signature(['Int', 'String', 'String'], 'Response'),
  },
  WebSocket: {
    attach: signature(['Server', 'String', signature(['Socket']), signature(['Socket', 'String']), signature(['Socket'])]),
    send: signature(['Socket', 'String']),
    close: signature(['Socket']),
  },
  Dom: {
    text: signature(['String'], 'String'),
    setText: signature(['String', 'String']),
    value: signature(['String'], 'String'),
    onClick: signature(['String', signature([])]),
  },
}));
