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
  Json: {
    parse: signature(['String'], 'JsonValue'),
    stringify: signature(['JsonValue'], 'String'),
    object: signature([], 'JsonValue'),
    array: signature([], 'JsonValue'),
    fromString: signature(['String'], 'JsonValue'),
    fromInt: signature(['Int'], 'JsonValue'),
    fromBool: signature(['Bool'], 'JsonValue'),
    isNull: signature(['JsonValue'], 'Bool'),
    isInt: signature(['JsonValue'], 'Bool'),
    string: signature(['JsonValue'], 'String'),
    int: signature(['JsonValue'], 'Int'),
    get: signature(['JsonValue', 'String'], 'JsonValue'),
    set: signature(['JsonValue', 'String', 'JsonValue']),
    at: signature(['JsonValue', 'Int'], 'JsonValue'),
    push: signature(['JsonValue', 'JsonValue']),
    length: signature(['JsonValue'], 'Int'),
  },
  State: {
    get: signature(['String'], 'JsonValue'),
    set: signature(['String', 'JsonValue']),
    remove: signature(['String']),
  },
  Text: {
    fromInt: signature(['Int'], 'String'),
    startsWith: signature(['String', 'String'], 'Bool'),
    stripPrefix: signature(['String', 'String'], 'String'),
    trim: signature(['String'], 'String'),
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
    id: signature(['Socket'], 'String'),
    sendTo: signature(['String', 'String']),
    close: signature(['Socket']),
  },
  Dom: {
    text: signature(['String'], 'String'),
    setText: signature(['String', 'String']),
    value: signature(['String'], 'String'),
    setValue: signature(['String', 'String']),
    onClick: signature(['String', signature([])]),
    onSubmit: signature(['String', signature([])]),
    setHidden: signature(['String', 'Bool']),
    setDisabled: signature(['String', 'Bool']),
    setPressed: signature(['String', 'Bool']),
    appendText: signature(['String', 'String', 'String']),
  },
  BrowserSocket: {
    connect: signature(['String', signature([]), signature(['String']), signature([])]),
    send: signature(['String'], 'Bool'),
  },
}));
