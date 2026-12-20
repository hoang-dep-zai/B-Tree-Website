// B-Tree simulator: minimum degree t = 2 (1-3 keys per node).
const T = 2;
class BTreeNode {
  constructor(leaf = true) { this.keys = []; this.children = []; this.leaf = leaf; }
}
class BTree {
  constructor() { this.root = new BTreeNode(true); }
  search(k, node = this.root) {
    let i = 0;
    while (i < node.keys.length && k > node.keys[i]) i++;
    if (i < node.keys.length && node.keys[i] === k) return node;
    return node.leaf ? null : this.search(k, node.children[i]);
  }
  splitChild(parent, i) {
    const full = parent.children[i], right = new BTreeNode(full.leaf);
    const middle = full.keys[T - 1];
    right.keys = full.keys.splice(T);
    full.keys.pop();
    if (!full.leaf) right.children = full.children.splice(T);
    parent.children.splice(i + 1, 0, right);
    parent.keys.splice(i, 0, middle);
  }
  insert(k) {
    if (this.search(k)) return false;
    let r = this.root;
    if (r.keys.length === 2 * T - 1) {
      const s = new BTreeNode(false); s.children[0] = r; this.root = s;
      this.splitChild(s, 0); this.insertNonFull(s, k);
    } else this.insertNonFull(r, k);
    return true;
  }
  insertNonFull(node, k) {
    let i = node.keys.length - 1;
    if (node.leaf) {
      node.keys.push(0);
      while (i >= 0 && k < node.keys[i]) { node.keys[i + 1] = node.keys[i]; i--; }
      node.keys[i + 1] = k;
    } else {
      while (i >= 0 && k < node.keys[i]) i--;
      i++;
      if (node.children[i].keys.length === 2 * T - 1) {
        this.splitChild(node, i);
        if (k > node.keys[i]) i++;
      }
      this.insertNonFull(node.children[i], k);
    }
  }
  remove(k) {
    if (!this.search(k)) return false;
    this.removeFrom(this.root, k);
    if (this.root.keys.length === 0 && !this.root.leaf) this.root = this.root.children[0];
    return true;
  }
  removeFrom(node, k) {
    let idx = 0;
    while (idx < node.keys.length && node.keys[idx] < k) idx++;
    if (idx < node.keys.length && node.keys[idx] === k) {
      if (node.leaf) node.keys.splice(idx, 1);
      else this.removeInternal(node, k, idx);
    } else {
      if (node.leaf) return;
      const atEnd = idx === node.keys.length;
      if (node.children[idx].keys.length < T) this.fill(node, idx);
      if (atEnd && idx > node.keys.length) this.removeFrom(node.children[idx - 1], k);
      else this.removeFrom(node.children[idx], k);
    }
  }
  removeInternal(node, k, idx) {
    const left = node.children[idx], right = node.children[idx + 1];
    if (left.keys.length >= T) {
      const pred = this.predecessor(left); node.keys[idx] = pred; this.removeFrom(left, pred);
    } else if (right.keys.length >= T) {
      const succ = this.successor(right); node.keys[idx] = succ; this.removeFrom(right, succ);
    } else {
      this.merge(node, idx); this.removeFrom(left, k);
    }
  }
  predecessor(node) { while (!node.leaf) node = node.children[node.keys.length]; return node.keys[node.keys.length - 1]; }
  successor(node) { while (!node.leaf) node = node.children[0]; return node.keys[0]; }
  fill(node, idx) {
    if (idx !== 0 && node.children[idx - 1].keys.length >= T) this.borrowPrev(node, idx);
    else if (idx !== node.keys.length && node.children[idx + 1].keys.length >= T) this.borrowNext(node, idx);
    else if (idx !== node.keys.length) this.merge(node, idx);
    else this.merge(node, idx - 1);
  }
  borrowPrev(node, idx) {
    const child = node.children[idx], sibling = node.children[idx - 1];
    child.keys.unshift(node.keys[idx - 1]);
    if (!child.leaf) child.children.unshift(sibling.children.pop());
    node.keys[idx - 1] = sibling.keys.pop();
  }
  borrowNext(node, idx) {
    const child = node.children[idx], sibling = node.children[idx + 1];
    child.keys.push(node.keys[idx]);
    if (!child.leaf) child.children.push(sibling.children.shift());
    node.keys[idx] = sibling.keys.shift();
  }
  merge(node, idx) {
    const child = node.children[idx], sibling = node.children[idx + 1];
    child.keys.push(node.keys[idx], ...sibling.keys);
    if (!child.leaf) child.children.push(...sibling.children);
    node.keys.splice(idx, 1); node.children.splice(idx + 1, 1);
  }
  values(node = this.root, out = []) {
    for (let i = 0; i < node.keys.length; i++) {
      if (!node.leaf) this.values(node.children[i], out);
      out.push(node.keys[i]);
    }
    if (!node.leaf) this.values(node.children[node.keys.length], out);
    return out;
  }
}
let tree = new BTree(), highlighted = null;
const svg = document.getElementById('treeSvg');
const statusEl = document.getElementById('status');
const input = document.getElementById('keyInput');
const NS = 'http://www.w3.org/2000/svg';
function say(message, type='normal') {
  statusEl.textContent = message;
  statusEl.style.background = type === 'good' ? '#e9f8f1' : type === 'bad' ? '#fff1ed' : '#f2f6ff';
  statusEl.style.color = type === 'good' ? '#16764e' : type === 'bad' ? '#a44331' : '#526786';
}
function svgEl(tag, attrs={}) {
  const el = document.createElementNS(NS, tag);
  Object.entries(attrs).forEach(([k,v]) => el.setAttribute(k,v));
  return el;
}
function layout(node, depth, xStart, xEnd, positions, edges) {
  const center = (xStart+xEnd)/2, y = 42 + depth*90;
  positions.push({node,x:center,y});
  if (!node.leaf) {
    const count = node.children.length, span = (xEnd-xStart)/count;
    node.children.forEach((child,i) => {
      const cx1=xStart+i*span, cx2=xStart+(i+1)*span;
      const childPos = {x:(cx1+cx2)/2,y:y+90};
      edges.push({x1:center,y1:y+25,x2:childPos.x,y2:childPos.y-25});
      layout(child,depth+1,cx1,cx2,positions,edges);
    });
  }
}
function draw() {
  svg.innerHTML='';
  const positions=[], edges=[];
  layout(tree.root,0,25,875,positions,edges);
  const maxDepth=Math.max(0,...positions.map(p=>p.y));
  svg.setAttribute('viewBox',`0 0 900 ${Math.max(360,maxDepth+80)}`);
  edges.forEach(e=>svg.appendChild(svgEl('line',{x1:e.x1,y1:e.y1,x2:e.x2,y2:e.y2,class:'tree-edge'})));
  positions.forEach(({node,x,y})=>{
    const width=Math.max(48,node.keys.length*42+12), height=34, left=x-width/2;
    const g=svgEl('g',{class:'tree-node'+(highlighted && node.keys.includes(highlighted)?' highlight':'')});
    g.appendChild(svgEl('rect',{x:left,y:y-17,width,height}));
    node.keys.forEach((key,i)=>{
      if(i>0) g.appendChild(svgEl('line',{x1:left+12+i*42-3,y1:y-12,x2:left+12+i*42-3,y2:y+12,class:'key-divider'}));
      const t=svgEl('text',{x:left+width*(i+0.5)/node.keys.length,y:y+1});
      t.textContent=key; g.appendChild(t);
    });
    svg.appendChild(g);
  });
  const count=tree.values().length;
  document.getElementById('keyCount').textContent=`${count} ${count===1?'key':'keys'}`;
}
function getValue() {
  const v=Number(input.value);
  if(input.value.trim()==='' || !Number.isInteger(v) || v<0 || v>9999) { say('Enter a whole number from 0 to 9999.','bad'); return null; }
  return v;
}
document.getElementById('insertBtn').addEventListener('click',()=>{
  const v=getValue(); if(v===null)return;
  highlighted=v;
  if(tree.insert(v)) say(`Inserted ${v}. The tree remains balanced.`, 'good');
  else say(`${v} is already in the tree. Duplicate keys are not added.`, 'bad');
  draw(); input.value='';
});
document.getElementById('searchBtn').addEventListener('click',()=>{
  const v=getValue(); if(v===null)return;
  const found=tree.search(v); highlighted=found?v:null;
  say(found?`Found ${v}! The matching node is highlighted.`:`${v} was not found in this B-Tree.`,found?'good':'bad'); draw();
});
document.getElementById('deleteBtn').addEventListener('click',()=>{
  const v=getValue(); if(v===null)return;
  highlighted=null;
  if(tree.remove(v)) say(`Deleted ${v}. The tree has been rebalanced if necessary.`, 'good');
  else say(`${v} is not in the tree, so nothing was deleted.`, 'bad');
  draw(); input.value='';
});
document.getElementById('resetBtn').addEventListener('click',()=>{
  tree=new BTree(); highlighted=null; say('Tree cleared. Start by inserting a number.'); draw();
});
document.getElementById('sampleBtn').addEventListener('click',()=>{
  tree=new BTree(); highlighted=null;
  [10,20,5,6,12,30,7,17,3,25,40,50].forEach(v=>tree.insert(v));
  say('Example loaded. Try searching for 17, inserting 22, or deleting 6.','good'); draw();
});
input.addEventListener('keydown',e=>{if(e.key==='Enter')document.getElementById('insertBtn').click();});
document.getElementById('menuToggle').addEventListener('click',()=>document.getElementById('nav').classList.toggle('open'));
document.querySelectorAll('#nav a').forEach(a=>a.addEventListener('click',()=>document.getElementById('nav').classList.remove('open')));
draw();
