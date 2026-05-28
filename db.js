const mysql = require('mysql2/promise');
require('dotenv').config();

// Membuat 'Pool' koneksi ke database.
// Pool lebih efisien daripada koneksi tunggal karena dapat menangani banyak permintaan (request)
// secara bersamaan dari berbagai user/karyawan gudang.
const dbPool = mysql.createPool({
    host: process.env.DB_HOST || 'localhost',
    user: process.env.DB_USER || 'root',
    password: process.env.DB_PASSWORD || '',
    database: process.env.DB_NAME || 'db_gudang',
    waitForConnections: true,
    connectionLimit: 10, // Maksimal 10 koneksi simultan
    queueLimit: 0
});

// Fungsi otomatis untuk menguji apakah koneksi ke database HeidiSQL berhasil
dbPool.getConnection()
    .then((connection) => {
        console.log('✅ Berhasil terhubung ke database db_gudang!');
        connection.release(); // Lepaskan koneksi kembali ke pool setelah test berhasil
    })
    .catch((err) => {
        console.error('❌ Gagal terhubung ke database. Cek XAMPP/MySQL Anda!');
        console.error('Detail Error:', err.message);
    });

// Ekspor pool agar bisa digunakan di file lain (misalnya saat mengambil stok barang)
module.exports = dbPool;