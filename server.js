const express = require('express');
const cors = require('cors');
const path = require('path');
const dbPool = require('./db'); // Menggunakan modul database yang dibuat di Fase 2
require('dotenv').config();

const app = express();
const PORT = process.env.PORT || 3000;

// Middleware
app.use(cors());
app.use(express.json());

// Menyajikan file statis dari folder 'public'
app.use(express.static(path.join(__dirname, 'public')));

// Fallback Route: Jika user mengakses root '/', kirimkan index.html secara eksplisit
app.get('/', (req, res) => {
    res.sendFile(path.join(__dirname, 'public', 'index.html'));
});

/**
 * ==========================================
 * 1. API UNTUK LOKASI GUDANG (CRUD LIVE)
 * ==========================================
 */

// A. GET ALL LOKASI: Mengambil semua daftar gudang aktif
app.get('/api/lokasi', async (req, res) => {
    try {
        const [rows] = await dbPool.query('SELECT id, nama_lokasi, alamat FROM lokasi_gudang ORDER BY id DESC');
        res.json({ success: true, data: rows });
    } catch (err) {
        res.status(500).json({ success: false, message: 'Gagal mengambil data lokasi', error: err.message });
    }
});

// B. CREATE LOKASI: Menambahkan gudang baru ke database
app.post('/api/lokasi', async (req, res) => {
    const { nama_lokasi, alamat } = req.body;
    if (!nama_lokasi || !alamat) {
        return res.status(400).json({ success: false, message: 'Nama lokasi dan alamat lengkap wajib diisi!' });
    }
    try {
        const [result] = await dbPool.query(
            'INSERT INTO lokasi_gudang (nama_lokasi, alamat) VALUES (?, ?)', 
            [nama_lokasi, alamat]
        );
        res.json({ success: true, message: `Sukses mendaftarkan gudang baru: "${nama_lokasi}"!`, id: result.insertId });
    } catch (err) {
        res.status(500).json({ success: false, message: 'Gagal menyimpan lokasi baru ke database', error: err.message });
    }
});

// C. UPDATE LOKASI: Mengubah informasi nama atau alamat gudang
app.put('/api/lokasi/:id', async (req, res) => {
    const { id } = req.params;
    const { nama_lokasi, alamat } = req.body;
    if (!nama_lokasi || !alamat) {
        return res.status(400).json({ success: false, message: 'Nama lokasi dan alamat lengkap wajib diisi!' });
    }
    try {
        const [result] = await dbPool.query(
            'UPDATE lokasi_gudang SET nama_lokasi = ?, alamat = ? WHERE id = ?', 
            [nama_lokasi, alamat, id]
        );
        if (result.affectedRows === 0) {
            return res.status(404).json({ success: false, message: 'Data lokasi tidak ditemukan!' });
        }
        res.json({ success: true, message: `Berhasil mengupdate lokasi gudang: "${nama_lokasi}"` });
    } catch (err) {
        res.status(500).json({ success: false, message: 'Gagal memperbarui data lokasi di database', error: err.message });
    }
});

// D. DELETE LOKASI: Menghapus gudang dari database
app.delete('/api/lokasi/:id', async (req, res) => {
    const { id } = req.params;
    try {
        // Validasi database keamanan tambahan: cek apakah gudang ini memiliki barang aktif dengan stok > 0
        const [stokRows] = await dbPool.query(
            'SELECT SUM(jumlah_stok) as total_stok FROM stok_gudang WHERE id_lokasi = ?', 
            [id]
        );
        
        if (stokRows[0] && stokRows[0].total_stok > 0) {
            return res.status(400).json({ 
                success: false, 
                message: 'Gagal! Gudang tidak bisa dihapus karena masih terdapat stok barang aktif didalamnya.' 
            });
        }
        
        const [result] = await dbPool.query('DELETE FROM lokasi_gudang WHERE id = ?', [id]);
        if (result.affectedRows === 0) {
            return res.status(404).json({ success: false, message: 'Gudang tidak ditemukan!' });
        }
        res.json({ success: true, message: 'Gudang telah berhasil dihapus dari sistem.' });
    } catch (err) {
        res.status(500).json({ success: false, message: 'Gagal menghapus data lokasi dari database', error: err.message });
    }
});


/**
 * ==========================================
 * 2. API UNTUK KATALOG BARANG (CRUD MASTER BARANG)
 * ==========================================
 */

// A. GET ALL BARANG: Mengambil semua daftar master barang
app.get('/api/barang', async (req, res) => {
    try {
        const [rows] = await dbPool.query(`
            SELECT b.id, b.kode_barang, b.nama_barang, b.satuan, b.id_kategori, k.nama_kategori 
            FROM master_barang b 
            LEFT JOIN kategori_barang k ON b.id_kategori = k.id 
            ORDER BY b.id DESC
        `);
        res.json({ success: true, data: rows });
    } catch (err) {
        res.status(500).json({ success: false, message: 'Gagal mengambil data katalog barang', error: err.message });
    }
});

// B. CREATE BARANG: Menambahkan jenis barang baru
app.post('/api/barang', async (req, res) => {
    const { kode_barang, nama_barang, satuan } = req.body;
    if (!kode_barang || !nama_barang || !satuan) {
        return res.status(400).json({ success: false, message: 'Kode barang, nama barang, dan satuan wajib diisi!' });
    }
    try {
        // Berikan kategori default (id 1) jika tidak ada
        const [result] = await dbPool.query(
            'INSERT INTO master_barang (kode_barang, nama_barang, id_kategori, satuan) VALUES (?, ?, 1, ?)', 
            [kode_barang, nama_barang, satuan]
        );
        res.json({ success: true, message: `Sukses mendaftarkan jenis barang baru: "${nama_barang}"!`, id: result.insertId });
    } catch (err) {
        if (err.code === 'ER_DUP_ENTRY') {
            return res.status(400).json({ success: false, message: 'Gagal! Kode Barang sudah terdaftar sebelumnya.' });
        }
        res.status(500).json({ success: false, message: 'Gagal menyimpan jenis barang baru', error: err.message });
    }
});

// C. UPDATE BARANG: Mengubah detail master barang
app.put('/api/barang/:id', async (req, res) => {
    const { id } = req.params;
    const { kode_barang, nama_barang, satuan } = req.body;
    if (!kode_barang || !nama_barang || !satuan) {
        return res.status(400).json({ success: false, message: 'Data isian tidak boleh kosong!' });
    }
    try {
        const [result] = await dbPool.query(
            'UPDATE master_barang SET kode_barang = ?, nama_barang = ?, satuan = ? WHERE id = ?', 
            [kode_barang, nama_barang, satuan, id]
        );
        if (result.affectedRows === 0) {
            return res.status(404).json({ success: false, message: 'Data barang tidak ditemukan!' });
        }
        res.json({ success: true, message: `Berhasil memperbarui data katalog: "${nama_barang}"` });
    } catch (err) {
        res.status(500).json({ success: false, message: 'Gagal mengupdate katalog barang', error: err.message });
    }
});

// D. DELETE BARANG: Menghapus jenis barang dari katalog
app.delete('/api/barang/:id', async (req, res) => {
    const { id } = req.params;
    try {
        // Cek apakah barang masih terdaftar dalam log stok_gudang
        const [stokRows] = await dbPool.query('SELECT COUNT(*) as count FROM stok_gudang WHERE id_barang = ?', [id]);
        if (stokRows[0].count > 0) {
            return res.status(400).json({ 
                success: false, 
                message: 'Gagal! Jenis barang tidak bisa dihapus karena telah terdistribusi sebagai stok di beberapa lokasi gudang.' 
            });
        }
        
        const [result] = await dbPool.query('DELETE FROM master_barang WHERE id = ?', [id]);
        if (result.affectedRows === 0) {
            return res.status(404).json({ success: false, message: 'Barang tidak ditemukan!' });
        }
        res.json({ success: true, message: 'Jenis barang berhasil dihapus dari katalog.' });
    } catch (err) {
        res.status(500).json({ success: false, message: 'Gagal menghapus jenis barang', error: err.message });
    }
});


/**
 * ==========================================
 * 3. API UNTUK MANAJEMEN STOK GUDANG (CRUD STOK)
 * ==========================================
 */

// A. GET ALL STOK: Mengambil sisa stok gabungan dengan Join tabel
app.get('/api/stok', async (req, res) => {
    try {
        const query = `
            SELECT 
                s.id AS id_stok,
                b.id AS id_barang,
                b.kode_barang,
                b.nama_barang,
                b.satuan,
                l.id AS id_lokasi,
                l.nama_lokasi,
                s.kondisi,
                s.jumlah_stok
            FROM stok_gudang s
            JOIN master_barang b ON s.id_barang = b.id
            JOIN lokasi_gudang l ON s.id_lokasi = l.id
            ORDER BY b.nama_barang ASC, s.kondisi ASC
        `;
        const [rows] = await dbPool.query(query);
        res.json({ success: true, data: rows });
    } catch (err) {
        res.status(500).json({ success: false, message: 'Gagal mengambil data stok dari database', error: err.message });
    }
});

// B. CREATE STOK: Mendaftarkan stok baru ke lokasi gudang tertentu
app.post('/api/stok', async (req, res) => {
    const { id_barang, id_lokasi, kondisi, jumlah_stok } = req.body;
    if (!id_barang || !id_lokasi || !kondisi || jumlah_stok === undefined || jumlah_stok < 0) {
        return res.status(400).json({ success: false, message: 'Harap lengkapi semua isian formulir stok!' });
    }
    try {
        // Cek jika barang di lokasi tersebut dengan kondisi tersebut sudah ada
        const [exist] = await dbPool.query(
            'SELECT id, jumlah_stok FROM stok_gudang WHERE id_barang = ? AND id_lokasi = ? AND kondisi = ?',
            [id_barang, id_lokasi, kondisi]
        );

        if (exist.length > 0) {
            // Jika sudah ada, tambahkan jumlah stok yang ada
            const newStock = parseInt(exist[0].jumlah_stok) + parseInt(jumlah_stok);
            await dbPool.query('UPDATE stok_gudang SET jumlah_stok = ? WHERE id = ?', [newStock, exist[0].id]);
            res.json({ success: true, message: 'Stok berhasil digabungkan ke data yang sudah ada!' });
        } else {
            // Jika belum ada, buat entri stok baru
            await dbPool.query(
                'INSERT INTO stok_gudang (id_barang, id_lokasi, kondisi, jumlah_stok) VALUES (?, ?, ?, ?)',
                [id_barang, id_lokasi, kondisi, jumlah_stok]
            );
            res.json({ success: true, message: 'Berhasil mendaftarkan stok barang baru ke gudang terpilih!' });
        }
    } catch (err) {
        res.status(500).json({ success: false, message: 'Gagal mendaftarkan data stok baru', error: err.message });
    }
});

// C. UPDATE STOK: Mengubah jumlah atau kondisi stok secara langsung
app.put('/api/stok/:id', async (req, res) => {
    const { id } = req.params;
    const { jumlah_stok, kondisi } = req.body;
    if (jumlah_stok === undefined || jumlah_stok < 0 || !kondisi) {
        return res.status(400).json({ success: false, message: 'Data update tidak valid!' });
    }
    try {
        const [result] = await dbPool.query(
            'UPDATE stok_gudang SET jumlah_stok = ?, kondisi = ? WHERE id = ?',
            [jumlah_stok, kondisi, id]
        );
        if (result.affectedRows === 0) {
            return res.status(404).json({ success: false, message: 'Data stok tidak ditemukan!' });
        }
        res.json({ success: true, message: 'Data stok gudang berhasil diperbarui!' });
    } catch (err) {
        res.status(500).json({ success: false, message: 'Gagal memperbarui stok', error: err.message });
    }
});

// D. DELETE STOK: Menghapus baris stok dari database
app.delete('/api/stok/:id', async (req, res) => {
    const { id } = req.params;
    try {
        const [result] = await dbPool.query('DELETE FROM stok_gudang WHERE id = ?', [id]);
        if (result.affectedRows === 0) {
            return res.status(404).json({ success: false, message: 'Data stok tidak ditemukan!' });
        }
        res.json({ success: true, message: 'Stok barang berhasil dihapus dari gudang terkait.' });
    } catch (err) {
        res.status(500).json({ success: false, message: 'Gagal menghapus data stok', error: err.message });
    }
});

// E. POST TRANSAKSI KELUAR: Mengurangi stok otomatis & mencatat log riwayat (Menggunakan Transaction)
app.post('/api/transaksi-keluar', async (req, res) => {
    const { id_stok, jumlah, keterangan } = req.body;

    if (!id_stok || !jumlah || jumlah <= 0) {
        return res.status(400).json({ success: false, message: 'Data input tidak valid!' });
    }

    const connection = await dbPool.getConnection();

    try {
        await connection.beginTransaction();

        const [stokRows] = await connection.query(
            'SELECT jumlah_stok FROM stok_gudang WHERE id = ? FOR UPDATE', 
            [id_stok]
        );

        if (stokRows.length === 0) {
            throw new Error('Data stok barang tidak ditemukan!');
        }

        const stokSekarang = stokRows[0].jumlah_stok;

        if (stokSekarang < jumlah) {
            throw new Error(`Stok tidak mencukupi! Sisa stok saat ini hanya ${stokSekarang}.`);
        }

        // Jalankan update sisa stok gudang
        await connection.query(
            'UPDATE stok_gudang SET jumlah_stok = jumlah_stok - ? WHERE id = ?',
            [jumlah, id_stok]
        );

        // Tambahkan ke log transaksi_stok
        await connection.query(
            'INSERT INTO transaksi_stok (id_stok, jenis_transaksi, jumlah, keterangan) VALUES (?, "Keluar", ?, ?)',
            [id_stok, jumlah, keterangan]
        );

        await connection.commit();
        res.json({ success: true, message: 'Stok berhasil terupdate dan transaksi penggunaan tercatat!' });

    } catch (err) {
        await connection.rollback();
        res.status(400).json({ success: false, message: err.message });
    } finally {
        connection.release();
    }
});

// Fungsi Otomatis Pengisian Data Contoh (Seeding) jika database Anda masih kosong
async function inisialisasiDataStok() {
    try {
        const [lokasi] = await dbPool.query('SELECT COUNT(*) as count FROM lokasi_gudang');
        if (lokasi[0].count === 0) {
            console.log('Inserting default locations...');
            await dbPool.query("INSERT INTO lokasi_gudang (nama_lokasi, alamat) VALUES ('Gudang Utama Jakarta', 'Jl. Sudirman No. 1'), ('Gudang Cabang Bandung', 'Jl. Asia Afrika No. 45')");
        }

        const [kategori] = await dbPool.query('SELECT COUNT(*) as count FROM kategori_barang');
        if (kategori[0].count === 0) {
            console.log('Inserting default categories...');
            await dbPool.query("INSERT INTO kategori_barang (nama_kategori) VALUES ('Alat Kantor'), ('Elektronik')");
        }

        const [barang] = await dbPool.query('SELECT COUNT(*) as count FROM master_barang');
        if (barang[0].count === 0) {
            console.log('Inserting default items...');
            await dbPool.query("INSERT INTO master_barang (kode_barang, nama_barang, id_kategori, satuan) VALUES ('BRG-001', 'Printer Epson L3210', 1, 'unit'), ('BRG-002', 'Monitor Samsung 24 Inch', 2, 'unit')");
        }

        const [stok] = await dbPool.query('SELECT COUNT(*) as count FROM stok_gudang');
        if (stok[0].count === 0) {
            console.log('Inserting default stock records...');
            const [[gudangJkt]] = await dbPool.query("SELECT id FROM lokasi_gudang WHERE nama_lokasi = 'Gudang Utama Jakarta'");
            const [[gudangBdg]] = await dbPool.query("SELECT id FROM lokasi_gudang WHERE nama_lokasi = 'Gudang Cabang Bandung'");
            const [[printer]] = await dbPool.query("SELECT id FROM master_barang WHERE kode_barang = 'BRG-001'");
            const [[monitor]] = await dbPool.query("SELECT id FROM master_barang WHERE kode_barang = 'BRG-002'");

            await dbPool.query("INSERT INTO stok_gudang (id_barang, id_lokasi, kondisi, jumlah_stok) VALUES (?, ?, 'Baru', 15)", [printer.id, gudangJkt.id]);
            await dbPool.query("INSERT INTO stok_gudang (id_barang, id_lokasi, kondisi, jumlah_stok) VALUES (?, ?, 'Bekas Layak Pakai', 5)", [printer.id, gudangBdg.id]);
            await dbPool.query("INSERT INTO stok_gudang (id_barang, id_lokasi, kondisi, jumlah_stok) VALUES (?, ?, 'Baru', 8)", [monitor.id, gudangJkt.id]);
        }
        console.log('✅ Inisialisasi data database siap!');
    } catch (err) {
        console.error('⚠️ Gagal mengisi data contoh otomatis:', err.message);
    }
}

// Jalankan Web Server
app.listen(PORT, async () => {
    console.log(`🚀 Server backend berjalan di port ${PORT}`);
    await inisialisasiDataStok();
});