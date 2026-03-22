// ========== Supabase Configuration ==========
const SUPABASE_URL = 'https://xwqtggurfvojqswlkclx.supabase.co';
const SUPABASE_KEY = 'sb_publishable_wywt3BS25-LAPXm2iFNURQ_Yae0aIPk';

// ========== Admin Password ==========
const ADMIN_PASSWORD = 'admin123';

// ========== Variables ==========
let items = [];
let currentFilter = 'all';
let searchTerm = '';
let currentImage = null;
let isAdmin = false;
let isSupabaseConnected = false;

// ========== Update Sync Status ==========
function updateSyncStatus(message, type = 'sync') {
    const statusDiv = document.getElementById('syncStatus');
    const statusText = document.getElementById('syncStatusText');
    if (statusDiv && statusText) {
        statusText.textContent = message;
        statusDiv.className = `sync-status ${type}`;
        
        if (type === 'success') {
            isSupabaseConnected = true;
        } else if (type === 'error') {
            isSupabaseConnected = false;
        }
    }
}

// ========== Update Login Button ==========
function updateLoginButton() {
    const loginBtn = document.getElementById('loginBtn');
    const loginText = document.getElementById('loginBtnText');
    const loginIcon = document.getElementById('loginIcon');
    
    if (loginBtn && loginText && loginIcon) {
        if (isAdmin) {
            loginBtn.classList.add('admin-mode');
            loginText.innerHTML = 'تسجيل الخروج';
            loginIcon.className = 'fas fa-sign-out-alt';
        } else {
            loginBtn.classList.remove('admin-mode');
            loginText.innerHTML = 'تسجيل الدخول';
            loginIcon.className = 'fas fa-lock';
        }
    }
}

// ========== Admin Functions ==========
function checkAdminStatus() {
    if (localStorage.getItem('isAdmin') === 'true') {
        isAdmin = true;
        document.querySelectorAll('.admin-only').forEach(el => el.classList.add('visible'));
        document.getElementById('adminBadge')?.classList.add('visible');
        updateLoginButton();
    }
}

function login() {
    const password = document.getElementById('adminPassword')?.value;
    if (password === ADMIN_PASSWORD) {
        isAdmin = true;
        localStorage.setItem('isAdmin', 'true');
        document.querySelectorAll('.admin-only').forEach(el => el.classList.add('visible'));
        document.getElementById('adminBadge')?.classList.add('visible');
        updateLoginButton();
        document.getElementById('loginModal')?.classList.remove('active');
        showToast('تم تسجيل الدخول بنجاح!', 'success');
        displayItems();
    } else {
        const errorEl = document.getElementById('loginError');
        if (errorEl) errorEl.style.display = 'block';
        setTimeout(() => { if (errorEl) errorEl.style.display = 'none'; }, 3000);
    }
}

function logout() {
    isAdmin = false;
    localStorage.removeItem('isAdmin');
    document.querySelectorAll('.admin-only').forEach(el => el.classList.remove('visible'));
    document.getElementById('adminBadge')?.classList.remove('visible');
    updateLoginButton();
    showToast('تم تسجيل الخروج', 'info');
    displayItems();
}

// ========== Toast ==========
function showToast(message, type = 'success') {
    const toast = document.createElement('div');
    toast.className = `toast ${type}`;
    toast.innerHTML = `<i class="fas ${type === 'success' ? 'fa-check-circle' : 'fa-exclamation-circle'}"></i><span>${message}</span>`;
    document.body.appendChild(toast);
    setTimeout(() => toast.remove(), 3000);
}

// ========== Save to Local Storage ==========
function saveToLocalStorage() {
    try {
        localStorage.setItem('lost_items_local', JSON.stringify(items));
        return true;
    } catch (e) {
        console.error('فشل الحفظ المحلي', e);
        return false;
    }
}

function loadFromLocalStorage() {
    try {
        const saved = localStorage.getItem('lost_items_local');
        if (saved) {
            items = JSON.parse(saved);
            return true;
        }
    } catch (e) {
        console.error('فشل تحميل التخزين المحلي', e);
    }
    return false;
}

// ========== Load Items from Supabase ==========
async function loadItemsFromSupabase() {
    try {
        updateSyncStatus('جاري التحميل من السحاب...', 'sync');
        
        const response = await fetch(`${SUPABASE_URL}/rest/v1/items?order=id.desc`, {
            headers: {
                'apikey': SUPABASE_KEY,
                'Authorization': `Bearer ${SUPABASE_KEY}`
            }
        });
        
        if (!response.ok) {
            throw new Error(`HTTP ${response.status}`);
        }
        
        const data = await response.json();
        
        if (data && data.length > 0) {
            items = data;
            saveToLocalStorage();
            updateSyncStatus('✅ متصل بالسحاب', 'success');
            showToast('تم تحميل البيانات من السحاب', 'success');
        } else {
            if (!loadFromLocalStorage()) {
                items = [];
            }
            updateSyncStatus('⚠️ لا توجد بيانات في السحاب', 'info');
        }
        
        updateStats();
        displayItems();
        return true;
        
    } catch (error) {
        console.error('خطأ في التحميل من السحاب:', error);
        updateSyncStatus('⚠️ غير متصل بالسحاب - عرض البيانات المحلية', 'error');
        
        if (loadFromLocalStorage()) {
            updateStats();
            displayItems();
            showToast('تم عرض البيانات المحلية', 'info');
        } else {
            items = [];
            displayItems();
        }
        return false;
    }
}

// ========== Add Item ==========
async function addItem(item) {
    if (!isAdmin) {
        showToast('❌ يجب تسجيل الدخول أولاً', 'error');
        return false;
    }
    
    const newItemWithId = {
        ...item,
        id: Date.now(),
        date_added: new Date().toISOString(),
        item_type: item.itemType,
        lost_date: item.lostDate
    };
    
    items.unshift(newItemWithId);
    saveToLocalStorage();
    updateStats();
    displayItems();
    
    if (isSupabaseConnected) {
        try {
            const response = await fetch(`${SUPABASE_URL}/rest/v1/items`, {
                method: 'POST',
                headers: {
                    'apikey': SUPABASE_KEY,
                    'Authorization': `Bearer ${SUPABASE_KEY}`,
                    'Content-Type': 'application/json',
                    'Prefer': 'return=representation'
                },
                body: JSON.stringify({
                    item_type: item.itemType,
                    brand: item.brand,
                    serial: item.serial || null,
                    status: item.status,
                    lost_date: item.lostDate,
                    location: item.location || null,
                    contact: item.contact,
                    description: item.description || null,
                    image: item.image || null
                })
            });
            
            if (response.ok) {
                const serverItem = await response.json();
                const index = items.findIndex(i => i.id === newItemWithId.id);
                if (index !== -1 && serverItem[0]) {
                    items[index] = { ...serverItem[0], image: item.image };
                    saveToLocalStorage();
                }
                showToast('✅ تم الحفظ في السحاب والمحلي', 'success');
            } else {
                showToast('⚠️ تم الحفظ محلياً فقط', 'info');
            }
        } catch (error) {
            console.error('فشل الحفظ في السحاب:', error);
            showToast('⚠️ تم الحفظ محلياً فقط', 'info');
        }
    } else {
        showToast('✅ تم الحفظ محلياً', 'success');
    }
    
    return true;
}

// ========== Update Status ==========
async function updateStatusItem(id, newStatus) {
    if (!isAdmin) {
        showToast('❌ يجب تسجيل الدخول أولاً', 'error');
        return false;
    }
    
    const index = items.findIndex(i => i.id === id);
    if (index !== -1) {
        items[index].status = newStatus;
        saveToLocalStorage();
        updateStats();
        displayItems();
    }
    
    if (isSupabaseConnected) {
        try {
            await fetch(`${SUPABASE_URL}/rest/v1/items?id=eq.${id}`, {
                method: 'PATCH',
                headers: {
                    'apikey': SUPABASE_KEY,
                    'Authorization': `Bearer ${SUPABASE_KEY}`,
                    'Content-Type': 'application/json'
                },
                body: JSON.stringify({ status: newStatus })
            });
        } catch (error) {
            console.error('فشل التحديث في السحاب:', error);
        }
    }
    
    showToast(newStatus === 'مسترجعة' ? '🎉 تم استرجاع القطعة!' : '✅ تم تحديث الحالة', 'success');
    return true;
}

// ========== Delete Item ==========
async function deleteItemFromDB(id) {
    if (!isAdmin) {
        showToast('❌ يجب تسجيل الدخول أولاً', 'error');
        return false;
    }
    
    items = items.filter(i => i.id !== id);
    saveToLocalStorage();
    updateStats();
    displayItems();
    
    if (isSupabaseConnected) {
        try {
            await fetch(`${SUPABASE_URL}/rest/v1/items?id=eq.${id}`, {
                method: 'DELETE',
                headers: {
                    'apikey': SUPABASE_KEY,
                    'Authorization': `Bearer ${SUPABASE_KEY}`
                }
            });
        } catch (error) {
            console.error('فشل الحذف في السحاب:', error);
        }
    }
    
    showToast('✅ تم حذف القطعة', 'success');
    return true;
}

// ========== Update Stats ==========
function updateStats() {
    const missing = items.filter(i => i.status === 'مفقودة').length;
    const stolen = items.filter(i => i.status === 'مسروقة').length;
    const returned = items.filter(i => i.status === 'مسترجعة').length;
    
    const missingEl = document.getElementById('missingCount');
    const stolenEl = document.getElementById('stolenCount');
    const returnedEl = document.getElementById('returnedCount');
    const totalEl = document.getElementById('totalCount');
    
    if (missingEl) missingEl.textContent = missing;
    if (stolenEl) stolenEl.textContent = stolen;
    if (returnedEl) returnedEl.textContent = returned;
    if (totalEl) totalEl.textContent = items.length;
}

// ========== Share Item ==========
async function shareItem(id) {
    const item = items.find(i => i.id === id);
    if (!item) return;
    
    let shareText = `🔍 *قطعة مفقودة/مسروقة* 🔍\n\n`;
    shareText += `📡 *النوع:* ${item.item_type || item.itemType}\n`;
    shareText += `🏷️ *الماركة:* ${item.brand}\n`;
    shareText += `🔢 *الرقم التسلسلي/MAC/IP:* ${item.serial || 'غير محدد'}\n`;
    shareText += `⚠️ *الحالة:* ${item.status}\n`;
    shareText += `📅 *تاريخ الفقدان:* ${item.lost_date ? new Date(item.lost_date).toLocaleDateString('ar-EG') : item.lostDate}\n`;
    shareText += `📍 *المكان:* ${item.location || 'غير محدد'}\n`;
    shareText += `📞 *للتواصل:* ${item.contact}\n`;
    if (item.description) {
        shareText += `📝 *وصف إضافي:* ${item.description}\n`;
    }
    shareText += `\n─ • ✨ • ─\n`;
    shareText += `🌐 منصة استرجاع القطع المفقودة\n`;
    shareText += `ساعد في إعادة القطعة لصاحبها 🤝`;
    
    if (item.image && navigator.share) {
        try {
            const response = await fetch(item.image);
            const blob = await response.blob();
            const file = new File([blob], 'item.jpg', { type: 'image/jpeg' });
            
            await navigator.share({
                title: 'قطعة مفقودة - منصة الاسترجاع',
                text: shareText,
                files: [file]
            });
            showToast('تمت المشاركة بنجاح', 'success');
        } catch (error) {
            if (navigator.share) {
                navigator.share({
                    title: 'قطعة مفقودة - منصة الاسترجاع',
                    text: shareText
                });
            } else {
                navigator.clipboard.writeText(shareText);
                showToast('تم نسخ التفاصيل للحافظة', 'success');
            }
        }
    } else if (navigator.share) {
        try {
            await navigator.share({
                title: 'قطعة مفقودة - منصة الاسترجاع',
                text: shareText
            });
            showToast('تمت المشاركة بنجاح', 'success');
        } catch (error) {
            navigator.clipboard.writeText(shareText);
            showToast('تم نسخ التفاصيل للحافظة', 'success');
        }
    } else {
        navigator.clipboard.writeText(shareText);
        showToast('تم نسخ التفاصيل للحافظة', 'success');
    }
}

// ========== Display Items ==========
function displayItems() {
    let filtered = items;
    
    if (currentFilter !== 'all') {
        filtered = filtered.filter(item => item.status === currentFilter);
    }
    
    if (searchTerm) {
        filtered = filtered.filter(item => 
            (item.item_type || '').toLowerCase().includes(searchTerm.toLowerCase()) ||
            (item.brand || '').toLowerCase().includes(searchTerm.toLowerCase()) ||
            (item.location || '').toLowerCase().includes(searchTerm.toLowerCase()) ||
            (item.serial || '').toLowerCase().includes(searchTerm.toLowerCase())
        );
    }
    
    const container = document.getElementById('itemsList');
    
    if (!container) return;
    
    if (filtered.length === 0) {
        container.innerHTML = `
            <div class="empty-state">
                <i class="fas fa-inbox"></i>
                <p>لا توجد قطع ${searchTerm ? 'تطابق بحثك' : ''}</p>
            </div>
        `;
        return;
    }
    
    container.innerHTML = filtered.map(item => {
        const badgeClass = item.status === 'مفقودة' ? 'missing' : (item.status === 'مسروقة' ? 'stolen' : 'returned');
        const badgeText = item.status === 'مفقودة' ? '❓ مفقودة' : (item.status === 'مسروقة' ? '⚠️ مسروقة' : '✅ مسترجعة');
        const lostDate = item.lost_date ? new Date(item.lost_date).toLocaleDateString('ar-EG') : (item.lostDate ? new Date(item.lostDate).toLocaleDateString('ar-EG') : '');
        
        let returnBtn = '';
        let deleteBtn = '';
        
        if (isAdmin) {
            if (item.status !== 'مسترجعة') {
                returnBtn = `<button class="btn-return" onclick="returnItem(${item.id})"><i class="fas fa-check"></i> استرجاع</button>`;
            } else {
                returnBtn = `<button class="btn-return" onclick="restoreItem(${item.id})" style="background:#f59e0b"><i class="fas fa-undo"></i> إعادة</button>`;
            }
            deleteBtn = `<button class="btn-delete" onclick="deleteItem(${item.id})"><i class="fas fa-trash"></i> حذف</button>`;
        } else {
            returnBtn = `<button class="btn-return" disabled style="opacity:0.5; cursor:not-allowed;"><i class="fas fa-lock"></i> للمدير فقط</button>`;
            deleteBtn = `<button class="btn-delete" disabled style="opacity:0.5; cursor:not-allowed;"><i class="fas fa-lock"></i> للمدير فقط</button>`;
        }
        
        return `
            <div class="item-card">
                ${item.image ? `<img src="${item.image}" class="item-image" onerror="this.style.display='none'">` : ''}
                <div class="item-content">
                    <div class="item-header">
                        <div class="item-title">📡 ${item.item_type || item.itemType} - ${item.brand}</div>
                        <span class="badge ${badgeClass}">${badgeText}</span>
                    </div>
                    <div class="item-details">
                        <div class="item-detail"><i class="fas fa-calendar"></i> ${lostDate}</div>
                        <div class="item-detail"><i class="fas fa-network-wired"></i> <strong>الرقم التسلسلي/MAC/IP:</strong> ${item.serial || 'غير محدد'}</div>
                        ${item.location ? `<div class="item-detail"><i class="fas fa-map-marker-alt"></i> ${item.location}</div>` : ''}
                        ${item.description ? `<div class="item-detail"><i class="fas fa-align-left"></i> ${item.description}</div>` : ''}
                    </div>
                    <div class="contact-info">
                        <i class="fas fa-phone-alt"></i>
                        <span>${item.contact}</span>
                    </div>
                    <div class="card-actions">
                        ${returnBtn}
                        <button class="btn-share" onclick="shareItem(${item.id})"><i class="fas fa-share-alt"></i> مشاركة</button>
                        ${deleteBtn}
                    </div>
                </div>
            </div>
        `;
    }).join('');
}

// ========== Actions ==========
async function returnItem(id) {
    if (!isAdmin) { showToast('❌ يجب تسجيل الدخول أولاً', 'error'); return; }
    if (confirm('✅ هل تم العثور على هذه القطعة؟')) await updateStatusItem(id, 'مسترجعة');
}

async function restoreItem(id) {
    if (!isAdmin) { showToast('❌ يجب تسجيل الدخول أولاً', 'error'); return; }
    if (confirm('🔄 هل تريد إعادة هذه القطعة للحالة المفقودة؟')) await updateStatusItem(id, 'مفقودة');
}

async function deleteItem(id) {
    if (!isAdmin) { showToast('❌ يجب تسجيل الدخول أولاً', 'error'); return; }
    if (confirm('⚠️ هل أنت متأكد من حذف هذه القطعة؟')) await deleteItemFromDB(id);
}

// ========== Event Listeners ==========
document.addEventListener('DOMContentLoaded', function() {
    checkAdminStatus();
    loadItemsFromSupabase();
    
    // Login Button
    document.getElementById('loginBtn')?.addEventListener('click', () => {
        if (isAdmin) logout();
        else document.getElementById('loginModal')?.classList.add('active');
    });
    
    document.getElementById('submitLogin')?.addEventListener('click', login);
    document.getElementById('closeModal')?.addEventListener('click', () => {
        document.getElementById('loginModal')?.classList.remove('active');
    });
    
    document.getElementById('refreshBtn')?.addEventListener('click', () => {
        loadItemsFromSupabase();
    });
    
    document.getElementById('themeToggle')?.addEventListener('click', () => {
        document.documentElement.toggleAttribute('data-theme');
        const icon = document.getElementById('themeToggle').querySelector('i');
        if (document.documentElement.hasAttribute('data-theme')) {
            icon.className = 'fas fa-sun';
        } else {
            icon.className = 'fas fa-moon';
        }
    });
    
    // Form Submit
    document.getElementById('addForm')?.addEventListener('submit', async (e) => {
        e.preventDefault();
        if (!isAdmin) { showToast('❌ يجب تسجيل الدخول أولاً', 'error'); return; }
        
        const itemType = document.getElementById('itemType').value;
        const brand = document.getElementById('brand').value;
        const serial = document.getElementById('serial').value;
        const status = document.getElementById('status').value;
        const lostDate = document.getElementById('lostDate').value;
        const location = document.getElementById('location').value;
        const contact = document.getElementById('contact').value;
        
        if (!itemType || !brand || !serial || !status || !lostDate || !location || !contact) {
            showToast('❌ جميع الحقول مطلوبة (ما عدا الصورة)', 'error');
            return;
        }
        
        const newItem = {
            itemType: itemType,
            brand: brand,
            serial: serial,
            status: status,
            lostDate: lostDate,
            location: location,
            contact: contact,
            description: document.getElementById('description').value,
            image: currentImage
        };
        
        const success = await addItem(newItem);
        if (success) {
            e.target.reset();
            currentImage = null;
            document.getElementById('imagePreview').style.display = 'none';
            document.getElementById('imagePreview').src = '';
        }
    });
    
    // Search
    document.getElementById('searchInput')?.addEventListener('input', (e) => {
        searchTerm = e.target.value;
        displayItems();
    });
    
    // Filter Tabs
    document.querySelectorAll('.filter-tab').forEach(tab => {
        tab.addEventListener('click', function() {
            document.querySelectorAll('.filter-tab').forEach(t => t.classList.remove('active'));
            this.classList.add('active');
            currentFilter = this.dataset.filter;
            displayItems();
        });
    });
    
    // Stats Cards Filter
    document.querySelectorAll('.stat-card').forEach(card => {
        card.addEventListener('click', function() {
            const filter = this.dataset.filter;
            if (filter) {
                document.querySelectorAll('.filter-tab').forEach(tab => {
                    if (tab.dataset.filter === filter) {
                        tab.click();
                    }
                });
            }
        });
    });
    
    // Image Upload
    document.getElementById('imageInput')?.addEventListener('change', function(e) {
        const file = e.target.files[0];
        if (file) {
            const reader = new FileReader();
            reader.onload = function(event) {
                const preview = document.getElementById('imagePreview');
                preview.src = event.target.result;
                preview.style.display = 'block';
                currentImage = event.target.result;
            };
            reader.readAsDataURL(file);
        }
    });
});