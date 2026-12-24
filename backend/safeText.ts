// Text the database can't store: half of an emoji (a long text cut at its limit) and the NUL character. One of them in a
// brief made the save fail AFTER the brand had paid, on every retry. Dropped while the request body is read, so no route
// has to think about it.
const UNSTORABLE = /\u0000|[\uD800-\uDBFF](?![\uDC00-\uDFFF])|(?<![\uD800-\uDBFF])[\uDC00-\uDFFF]/g;

/** JSON.parse reviver for express.json(). */
export function storableText(_key: string, value: any): any {
  return typeof value === "string" ? value.replace(UNSTORABLE, "") : value;
}
