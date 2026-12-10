const ADMIN_API_URL = window.APP_CONFIG?.ADMIN_API_URL ?? "http://localhost:3001";
const adminFetch = async (url, options = {}) => {
 const response = await fetch(url, { ...options, credentials: "include" });
 if (response.status === 401) window.dispatchEvent(new Event("admin:unauthorized"));
 return response;
};

const state={period:'daily',activeView:'overview',salesSeries:[],products:[
{name:'Pink Garden Rose',price:68,stock:42,category:'Rose',description:'Single pink rose stem',image:''},
{name:'Golden Sunflower',price:48,stock:35,category:'Sunflower',description:'Single sunflower stem',image:''},
{name:'White Peony',price:82,stock:18,category:'Peony',description:'Single white peony stem',image:''},
{name:'Pink Tulip',price:52,stock:28,category:'Tulip',description:'Single pink tulip stem',image:''},
{name:'Pink Orchid',price:70,stock:12,category:'Orchid',description:'Single pink orchid stem',image:''}
],orders:[
{number:'PS-204881',customer:'Maya Roberts',email:'maya@example.com',address:'18 Willow Lane, Portland, OR',region:'Portland',items:[{name:'Pink Garden Rose',qty:2,price:68},{name:'Lavender Stem',qty:1,price:36}],total:172,status:'confirmed',date:'Today, 10:42'},
{number:'PS-204879',customer:'Daniel Kim',email:'daniel@example.com',address:'44 Market Street, Seattle, WA',region:'Seattle',items:[{name:'Golden Sunflower',qty:3,price:48}],total:144,status:'processing',date:'Today, 09:18'},
{number:'PS-204872',customer:'Amelia Scott',email:'amelia@example.com',address:'9 Garden Row, Austin, TX',region:'Austin',items:[{name:'Pink Tulip',qty:4,price:52}],total:208,status:'confirmed',date:'Yesterday, 16:05'},
{number:'PS-204866',customer:'Noah Williams',email:'noah@example.com',address:'72 Oak Avenue, Boston, MA',region:'Boston',items:[{name:'Pink Orchid',qty:1,price:70}],total:70,status:'refunded',date:'Yesterday, 12:31'}
],messages:[
{name:'Sofia Green',email:'sofia@example.com',subject:'Wedding flower enquiry',message:'I need soft pink stems for a 120 guest wedding.',time:'8 min'},
{name:'Marcus Bell',email:'marcus@example.com',subject:'Restaurant interior',message:'Can you prepare a weekly floral plan for our dining room?',time:'31 min'},
{name:'Leah Stone',email:'leah@example.com',subject:'Delivery question',message:'Do you deliver to the North Portland area this Saturday?',time:'2 hr'}
],refunds:[
{number:'PS-204866',customer:'Noah Williams',amount:70,reason:'Delivery damaged',status:'Pending'}
],notifications:[]};
state.products=[];state.orders=[];state.messages=[];state.refunds=[];state.notifications=[];

const money=value=>`$${Number(value).toLocaleString(undefined,{maximumFractionDigits:0})}`;
function showView(view){state.activeView=view;document.querySelectorAll('.view').forEach(section=>section.classList.toggle('active',section.id===view));document.querySelectorAll('.nav-link').forEach(button=>button.classList.toggle('active',button.dataset.view===view));document.getElementById('viewTitle').textContent={overview:'Overview',orders:'Orders',products:'Products',messages:'Messages',analytics:'Analytics',refunds:'Refunds'}[view];document.querySelector('.sidebar').classList.remove('open')}

document.querySelectorAll('.nav-link').forEach(button=>button.addEventListener('click',()=>showView(button.dataset.view)));
document.querySelectorAll('[data-open-view]').forEach(button=>button.addEventListener('click',()=>showView(button.dataset.openView)));
document.querySelector('.menu-toggle').addEventListener('click',()=>document.querySelector('.sidebar').classList.toggle('open'));

function successfulOrders(){return state.orders.filter(order=>order.status==='confirmed')}
function renderMetrics(){const revenue=successfulOrders().reduce((sum,order)=>sum+order.total,0);const average=successfulOrders().length?revenue/successfulOrders().length:0;const refunds=state.refunds.reduce((sum,refund)=>sum+(refund.status==='Pending'||refund.status==='Approved'?refund.amount:0),0);document.getElementById('revenueMetric').textContent=money(revenue);document.getElementById('ordersMetric').textContent=state.orders.length;document.getElementById('averageMetric').textContent=money(average);document.getElementById('refundMetric').textContent=money(refunds);document.getElementById('refundCount').textContent=`${state.refunds.length} requests`;document.getElementById('orderCount').textContent=state.orders.length;document.getElementById('messageCount').textContent=state.messages.length}

function renderChart(containerId){const chart=document.getElementById(containerId);if(!chart)return;const series=state.salesSeries;const max=Math.max(...series.map(point=>point.value),1);chart.innerHTML=series.map(point=>`<div class="chart-bar"><i style="height:${Math.max(12,point.value/max*165)}px" title="${money(point.value)}"></i><span>${point.label}</span></div>`).join('')||'<p>No order data for this period</p>'}

function renderRegions(){const totals={};state.orders.forEach(order=>totals[order.region]=(totals[order.region]||0)+order.total);const entries=Object.entries(totals).sort((a,b)=>b[1]-a[1]);const max=Math.max(...entries.map(item=>item[1]),1);const html=entries.map(([region,total])=>`<div class="region-row"><strong>${region}</strong><div class="region-track"><i style="width:${total/max*100}%"></i></div><span>${money(total)}</span></div>`).join('');document.getElementById('regionList').innerHTML=html||'<p>No regional data</p>';document.getElementById('analyticsRegions').innerHTML=html||'<p>No regional data</p>'}

function renderTopFlowers(){const totals={};state.orders.forEach(order=>order.items.forEach(item=>totals[item.name]=(totals[item.name]||0)+item.qty));const entries=Object.entries(totals).sort((a,b)=>b[1]-a[1]);document.getElementById('topFlowers').innerHTML=entries.map(([name,qty],index)=>`<div class="rank-row"><div class="flower-thumb"></div><div><strong>${name}</strong><span>${qty} stems sold</span></div><b>#${index+1}</b></div>`).join('')||'<p>No sales data</p>'}

function renderRecentOrders(){document.getElementById('recentOrders').innerHTML=state.orders.slice(0,4).map(order=>`<div class="table-row"><div><strong>${order.number}</strong><span>${order.customer}</span></div><strong>${money(order.total)}</strong><span>${order.status}</span></div>`).join('')}

function renderOrders(){const query=document.getElementById('orderSearch').value.toLowerCase();const status=document.getElementById('orderStatusFilter').value;const rows=state.orders.filter(order=>(status==='all'||order.status===status)&&(order.number.toLowerCase().includes(query)||order.customer.toLowerCase().includes(query)||order.address.toLowerCase().includes(query)));document.getElementById('orderTable').innerHTML=rows.map(order=>`<tr><td><strong>${order.number}</strong><br><small>${order.date}</small></td><td>${order.customer}<br><small>${order.email}</small></td><td>${order.address}</td><td>${order.items.reduce((sum,item)=>sum+item.qty,0)}</td><td><strong>${money(order.total)}</strong></td><td><span class="status status-${order.status}">${order.status}</span></td><td><button class="table-action" data-order="${order.number}">View</button></td></tr>`).join('')||'<tr><td colspan="7">No matching orders</td></tr>'}

function renderProducts(){document.getElementById('productTable').innerHTML=state.products.map((product,index)=>`<tr><td><strong>${product.name}</strong></td><td>${product.description}</td><td><strong>${money(product.price)}</strong></td><td>${product.stock}</td><td><span class="status status-confirmed">Active</span></td><td><button class="table-action" data-edit-product="${index}">Edit</button> <button class="table-action" data-remove-product="${index}">Remove</button></td></tr>`).join('')}

function renderMessages(){document.getElementById('messageList').innerHTML=state.messages.map((message,index)=>`<article class="message-row"><div class="message-avatar">${message.name.split(' ').map(word=>word[0]).join('').slice(0,2)}</div><div><strong>${message.name} - ${message.subject}</strong><p>${message.message}</p></div><time>${message.time}</time></article>`).join('')||'<p>No messages</p>'}

function renderRefunds(){document.getElementById('refundTable').innerHTML=state.refunds.map((refund,index)=>`<tr><td><strong>${refund.number}</strong></td><td>${refund.customer}</td><td>${money(refund.amount)}</td><td>${refund.reason}</td><td><span class="status status-${refund.status.toLowerCase()}">${refund.status}</span></td><td><button class="table-action" data-refund="${index}">${refund.status==='Pending'?'Process':'View'}</button></td></tr>`).join('')||'<tr><td colspan="6">No refund requests</td></tr>'}

function renderNotifications(){document.getElementById('notificationList').innerHTML=state.notifications.map(item=>`<article class="notification-item"><strong>${item.title}</strong><p>${item.text}</p><span>${item.time}</span></article>`).join('');document.getElementById('notificationCount').textContent=state.notifications.length}

function renderAll(){renderMetrics();renderChart('revenueChart');renderChart('analyticsChart');renderRegions();renderTopFlowers();renderRecentOrders();renderOrders();renderProducts();renderMessages();renderRefunds();renderNotifications()}

renderAll();

document.querySelectorAll('[data-chart-filter] button,[data-analytics-filter] button').forEach(button=>button.addEventListener('click',()=>{state.period=button.dataset.period;document.querySelectorAll('[data-chart-filter] button,[data-analytics-filter] button').forEach(item=>item.classList.toggle('active',item.dataset.period===state.period));syncAdminData()}));
document.getElementById('orderSearch').addEventListener('input',renderOrders);document.getElementById('orderStatusFilter').addEventListener('change',renderOrders);

document.getElementById('notificationButton').addEventListener('click',()=>document.getElementById('notificationDrawer').classList.add('open'));document.querySelectorAll('[data-close]').forEach(button=>button.addEventListener('click',()=>{const target=document.getElementById(button.dataset.close);target.hidden=target.classList.contains('modal')?true:undefined;if(target.classList.contains('drawer'))target.classList.remove('open')}));

function openProductModal(index=-1){const modal=document.getElementById('productModal');const form=document.getElementById('productForm');form.reset();form.dataset.editIndex=index>=0?String(index):'';document.getElementById('productModalTitle').textContent=index>=0?'Edit flower':'Add flower';if(index>=0){const product=state.products[index];for(const key of ['name','price','stock','category','description'])if(form.elements[key])form.elements[key].value=product[key]||''}modal.hidden=false}
[document.getElementById('addProductButton'),document.getElementById('addProductButtonTwo')].forEach(button=>button?.addEventListener('click',()=>openProductModal()));

document.getElementById('productForm').addEventListener('submit', async event => {
 event.preventDefault();
 const form = event.currentTarget;
 if (form.dataset.submitting === 'true') return;

 form.dataset.submitting = 'true';
 const submitButton = form.querySelector('button[type="submit"]');
 const buttonLabel = submitButton.textContent;
 submitButton.disabled = true;
 submitButton.textContent = 'Saving...';
 const data = Object.fromEntries(new FormData(form).entries());
 const product = { name: data.name, price: Number(data.price), stock: Number(data.stock), category: data.category, description: data.description, image: '' };
 const index = form.dataset.editIndex === '' ? -1 : Number(form.dataset.editIndex);
 try {
  let response;
  if (index >= 0) {
   const existing = state.products[index];
   response = await adminFetch(`${ADMIN_API_URL}/api/products/${existing.id}`, {
    method: 'PUT',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(product)
   });
  } else {
   response = await adminFetch(`${ADMIN_API_URL}/api/products`, {
    method: 'POST',
    body: new FormData(form)
   });
  }
  if (!response.ok) {
   const result = await response.json();
   throw new Error(result.error || 'Could not save product.');
  }
  document.getElementById('productModal').hidden = true;
  await syncAdminData();
 } catch (error) {
  window.alert(error.message || 'Could not save product.');
 } finally {
  form.dataset.submitting = 'false';
  submitButton.disabled = false;
  submitButton.textContent = buttonLabel;
 }
});

async function readApiResponse(response){const result=await response.json();if(!response.ok)throw new Error(result.error||'Admin API request failed.');return result}
async function syncAdminData(){
 const apiStatus=document.getElementById('adminApiStatus');
 try{
  const healthResponse=await adminFetch(`${ADMIN_API_URL}/api/health`);
  if(!healthResponse.ok)throw new Error('Admin API offline.');
  await healthResponse.json();
  if(apiStatus){apiStatus.textContent='API connected';apiStatus.className='api-status connected'}
  const [incomingOrders,incomingEnquiries,incomingProducts,incomingRefunds,dashboard]=await Promise.all([
   adminFetch(`${ADMIN_API_URL}/api/orders`).then(readApiResponse),
   adminFetch(`${ADMIN_API_URL}/api/enquiries`).then(readApiResponse),
   adminFetch(`${ADMIN_API_URL}/api/products`).then(readApiResponse),
   adminFetch(`${ADMIN_API_URL}/api/refunds`).then(readApiResponse),
   adminFetch(`${ADMIN_API_URL}/api/dashboard?period=${state.period}`).then(readApiResponse)
  ]);
  const previousCount=state.orders.length;
  state.orders=incomingOrders.map(order=>({number:order.id,customer:order.customer,email:order.email||'',address:order.address,region:order.region||'Unspecified',items:(order.items||[]).map(item=>({name:item.name,qty:item.quantity||item.qty||1,price:item.price||0})),total:Number(order.total)||0,status:order.status||'confirmed',date:order.createdAt?new Date(order.createdAt).toLocaleString():'Recently'}));
  if(incomingOrders.length>previousCount&&previousCount>0){state.notifications.unshift({title:`New order ${incomingOrders[0].id}`,text:`${incomingOrders[0].customer} placed an order`,time:'Just now'})}
  const unreadCount=incomingEnquiries.filter(item=>item.unread).length;
  document.getElementById('messageCount').textContent=unreadCount;
  state.messages=incomingEnquiries.map(item=>({id:item.id,name:item.name,email:item.email,subject:item.subject||'Enquiry',message:item.message,time:item.createdAt?new Date(item.createdAt).toLocaleTimeString([],{hour:'2-digit',minute:'2-digit'}):'Recently'}));
  state.products=incomingProducts;
  state.refunds=incomingRefunds.map(item=>({id:item.id,number:item.orderId||item.id,customer:item.customer,amount:Number(item.amount)||0,reason:item.reason||'',status:item.status.charAt(0).toUpperCase()+item.status.slice(1)}));
  state.salesSeries=dashboard.salesSeries||[];
  renderAll()
 }catch(error){
  if(apiStatus){apiStatus.textContent='API offline';apiStatus.className='api-status offline'}
  console.error('Could not sync admin data:',error)
 }
}
const adminSyncTimer=setInterval(syncAdminData,10000);syncAdminData();
window.addEventListener("admin:unauthorized",()=>clearInterval(adminSyncTimer),{once:true});

let currentOrderNumber=null;document.getElementById('orderStatusSelect').addEventListener('change',()=>{const btn=document.getElementById('updateOrderStatusBtn');btn.disabled=!document.getElementById('orderStatusSelect').value});document.getElementById('updateOrderStatusBtn').addEventListener('click',async()=>{const status=document.getElementById('orderStatusSelect').value;if(!status||!currentOrderNumber)return;try{const response=await adminFetch(`${ADMIN_API_URL}/api/orders/${encodeURIComponent(currentOrderNumber)}/status`,{method:'PATCH',headers:{'Content-Type':'application/json'},body:JSON.stringify({status})});const updatedOrder=await readApiResponse(response);const orderIndex=state.orders.findIndex(item=>item.number===currentOrderNumber);if(orderIndex>=0)state.orders[orderIndex].status=updatedOrder.status;renderAll();await syncAdminData();document.getElementById('orderStatusSelect').value='';document.getElementById('updateOrderStatusBtn').disabled=true;const modal=document.getElementById('orderModal');const data=state.orders.find(item=>item.number===currentOrderNumber);if(data){document.getElementById('orderDetails').innerHTML=`<div class="order-detail-grid"><div class="detail-block"><h3>Buyer</h3><p><strong>${data.customer}</strong></p><p>${data.email}</p><p>${data.address}</p></div><div class="detail-block"><h3>Order summary</h3>${data.items.map(item=>`<p>${item.qty} × ${item.name} - ${money(item.price*item.qty)}</p>`).join('')}<p><strong>Total: ${money(data.total)}</strong></p><p style="margin-top:12px;padding-top:12px;border-top:1px solid rgba(24,54,44,0.16)"><strong>Status: ${data.status}</strong></p></div></div>`}}catch(error){window.alert(error.message||'Could not update order.')}});document.addEventListener('click',async event=>{const remove=event.target.closest('[data-remove-product]');if(remove){const product=state.products[Number(remove.dataset.removeProduct)];try{const response=await adminFetch(`${ADMIN_API_URL}/api/products/${product.id}`,{method:'DELETE'});if(!response.ok){const result=await response.json();throw new Error(result.error||'Could not remove product.')}await syncAdminData()}catch(error){window.alert(error.message||'Could not remove product.')}}const edit=event.target.closest('[data-edit-product]');if(edit)openProductModal(Number(edit.dataset.editProduct));const order=event.target.closest('[data-order]');if(order){currentOrderNumber=order.dataset.order;const data=state.orders.find(item=>item.number===order.dataset.order);if(!data)return;document.getElementById('orderModalTitle').textContent=data.number;document.getElementById('orderStatusSelect').value='';document.getElementById('updateOrderStatusBtn').disabled=true;document.getElementById('orderDetails').innerHTML=`<div class="order-detail-grid"><div class="detail-block"><h3>Buyer</h3><p><strong>${data.customer}</strong></p><p>${data.email}</p><p>${data.address}</p></div><div class="detail-block"><h3>Order summary</h3>${data.items.map(item=>`<p>${item.qty} × ${item.name} - ${money(item.price*item.qty)}</p>`).join('')}<p><strong>Total: ${money(data.total)}</strong></p><p style="margin-top:12px;padding-top:12px;border-top:1px solid rgba(24,54,44,0.16)"><strong>Status: ${data.status}</strong></p></div></div>`;document.getElementById('orderModal').hidden=false}const refund=event.target.closest('[data-refund]');if(refund){const item=state.refunds[Number(refund.dataset.refund)];if(item?.status==='Pending'){try{const response=await adminFetch(`${ADMIN_API_URL}/api/refunds/${item.id}`,{method:'PATCH',headers:{'Content-Type':'application/json'},body:JSON.stringify({status:'approved'})});if(!response.ok){const result=await response.json();throw new Error(result.error||'Could not update refund.')}await syncAdminData()}catch(error){window.alert(error.message||'Could not update refund.')}}}});
