import test from "node:test";
import assert from "node:assert/strict";
import { readTopic, topicSourceLabel } from "../src/utils/afn.js";

test("recognizes links from both maps without changing existing saved metadata", () => {
  const encoded = new URLSearchParams({afn:"tjsp~matematica-equacoes~primeiro-grau",tema:"Matemática › Equações › 1º grau"});
  const tjsp=readTopic("?"+encoded);
  assert.deepEqual(tjsp,{id:"tjsp~matematica-equacoes~primeiro-grau",label:"Matemática › Equações › 1º grau"});
  assert.equal(topicSourceLabel(tjsp),"Mapa TJSP");
  const afn=readTopic("?afn=matematica-0-1&tema=Equa%C3%A7%C3%B5es");
  assert.equal(topicSourceLabel(afn),"Mapa AFN");
  assert.notEqual(tjsp.id,afn.id);
});
test("a TJSP parent includes descendants, but not corresponding AFN topics",()=>{
  const parent=readTopic("?afn=tjsp~matematica-0-1&tema=Equa%C3%A7%C3%B5es");
  const ids=["tjsp~matematica-0-1","tjsp~matematica-0-1~primeiro-grau","matematica-0-1","matematica-0-1~primeiro-grau","tjsp~matematica-0-10"];
  const scoped=ids.filter(id=>id===parent.id||id.startsWith(parent.id+"~"));
  assert.deepEqual(scoped,ids.slice(0,2));
  assert.equal(readTopic("?afn=%3Cscript%3E&tema=Invalido"),null);
});
