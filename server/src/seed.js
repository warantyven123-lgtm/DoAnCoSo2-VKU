import 'dotenv/config';
import bcrypt from 'bcryptjs';
import { prisma } from './config/prisma.js';

async function main() {
  console.log('Seeding Animal Rescue Map database (Da Nang)...');

  // 1. Categories
  const categoryData = [
    { name: 'Chó', slug: 'dog', icon: 'dog' },
    { name: 'Mèo', slug: 'cat', icon: 'cat' },
    { name: 'Động vật khác', slug: 'other', icon: 'bird' },
  ];

  const categories = {};
  for (const cat of categoryData) {
    const saved = await prisma.category.upsert({
      where: { slug: cat.slug },
      update: { name: cat.name, icon: cat.icon },
      create: cat,
    });
    categories[cat.slug] = saved;
  }

  // 2. Demo Users (password: 123456)
  const passwordHash = await bcrypt.hash('123456', 10);

  const admin = await prisma.user.upsert({
    where: { email: 'admin@vku.udn.vn' },
    update: {},
    create: {
      name: 'Quản trị viên Hệ thống',
      email: 'admin@vku.udn.vn',
      passwordHash,
      phone: '0905000001',
      role: 'admin',
      isVerified: true,
    },
  });

  const volunteer1 = await prisma.user.upsert({
    where: { email: 'tnv@vku.udn.vn' },
    update: {},
    create: {
      name: 'Trạm Cứu Hộ Paws Đà Nẵng',
      email: 'tnv@vku.udn.vn',
      passwordHash,
      phone: '0905111222',
      role: 'volunteer',
      isVerified: true,
    },
  });

  const volunteer2 = await prisma.user.upsert({
    where: { email: 'thuy@vku.udn.vn' },
    update: {},
    create: {
      name: 'Phòng khám Thú y Sơn Trà',
      email: 'thuy@vku.udn.vn',
      passwordHash,
      phone: '0905333444',
      role: 'volunteer',
      isVerified: true,
    },
  });

  const reporter = await prisma.user.upsert({
    where: { email: 'user@vku.udn.vn' },
    update: {},
    create: {
      name: 'Lê Bảo Khanh',
      email: 'user@vku.udn.vn',
      passwordHash,
      phone: '0947158505',
      role: 'user',
      isVerified: false,
    },
  });

  // Skip post seeding if already populated
  const existingCount = await prisma.rescuePost.count();
  if (existingCount > 0) {
    console.log(`Database already has ${existingCount} rescue posts. Skipping post seed.`);
    return;
  }

  const now = Date.now();
  const daysAgo = (d) => new Date(now - d * 24 * 60 * 60 * 1000);

  const samplePosts = [
    {
      title: 'Chó cỏ bị tai nạn giao thông gần Cầu Rồng',
      description:
        'Bé chó màu vàng khoảng 8kg bị xe máy va quẹt ở chân sau bên phải, không tự đứng dậy được, đang nằm nép sát vỉa hè. Cần tình nguyện viên có lồng và xe hỗ trợ đưa đi thú y gấp.',
      categoryId: categories.dog.id,
      urgency: 'urgent',
      status: 'pending',
      latitude: 16.0611,
      longitude: 108.2275,
      address: 'Đầu cầu Rồng, đường Nguyễn Văn Linh, Hải Châu',
      district: 'Hải Châu',
      contactPhone: '0947158505',
      isSensitive: false,
      reporterId: reporter.id,
      createdAt: daysAgo(0),
      comments: [
        {
          userId: volunteer1.id,
          content: 'Trạm Paws đã nhận tin, đội tình nguyện viên cách đó 10 phút đang mang lồng qua!',
        },
      ],
    },
    {
      title: 'Đàn mèo con 4 bé bị bỏ rơi trong thùng giấy',
      description:
        'Phát hiện thùng carton có 4 bé mèo con khoảng 3 tuần tuổi chưa mở mắt hết, gần khu vực công viên. Đã đặt tạm ít sữa ấm nhưng rất cần người nhận foster vì trời sắp mưa.',
      categoryId: categories.cat.id,
      urgency: 'urgent',
      status: 'pending',
      latitude: 16.0748,
      longitude: 108.2412,
      address: 'Công viên Biển Đông, đường Võ Nguyên Giáp, Sơn Trà',
      district: 'Sơn Trà',
      contactPhone: '0947158505',
      isSensitive: true,
      reporterId: reporter.id,
      createdAt: daysAgo(0),
      comments: [],
    },
    {
      title: 'Chó Poodle đi lạc có vòng cổ màu đỏ',
      description:
        'Bé Poodle màu nâu đỏ đi lạc gần cổng trường VKU, rất ngoan và quấn người, có đeo vòng cổ nhưng không có thẻ tên. Hiện mình đang giữ tạm tại quán cà phê đối diện.',
      categoryId: categories.dog.id,
      urgency: 'normal',
      status: 'accepted',
      latitude: 15.9752,
      longitude: 108.2531,
      address: '470 Trần Đại Nghĩa, Hòa Quý, Ngũ Hành Sơn (gần VKU)',
      district: 'Ngũ Hành Sơn',
      contactPhone: '0905111222',
      isSensitive: false,
      reporterId: reporter.id,
      assignedVolunteerId: volunteer1.id,
      createdAt: daysAgo(1),
      comments: [
        {
          userId: volunteer1.id,
          content: 'Đã tiếp nhận ca và đăng tin tìm chủ trên nhóm khu vực Ngũ Hành Sơn.',
        },
      ],
    },
    {
      title: 'Mèo mướp bị thương ở chân, có dấu hiệu bị đánh',
      description:
        'Bé mèo mướp trưởng thành trốn dưới gầm xe trong kiệt nhỏ, chân trước sưng to và rất hoảng sợ. Đánh dấu ca nhạy cảm để bảo vệ vị trí chính xác khỏi kẻ xấu.',
      categoryId: categories.cat.id,
      urgency: 'urgent',
      status: 'treating',
      latitude: 16.0668,
      longitude: 108.1986,
      address: 'Kiệt 120 Điện Biên Phủ, Thanh Khê',
      district: 'Thanh Khê',
      contactPhone: '0905333444',
      isSensitive: true,
      reporterId: volunteer1.id,
      assignedVolunteerId: volunteer2.id,
      createdAt: daysAgo(2),
      comments: [
        {
          userId: volunteer2.id,
          content: 'Bé đã được chụp X-quang tại phòng khám, không gãy xương, đang truyền dịch và theo dõi.',
        },
      ],
    },
    {
      title: 'Chó mẹ sinh con tại bãi đất trống gần cầu vượt Ngã Ba Huế',
      description:
        'Chó mẹ khá gầy cùng 3 chó con mới sinh ở khu vực bãi đất trống nhiều cỏ rậm. Cần hỗ trợ thức ăn và chuyển đến nơi trú ẩn an toàn trước mùa mưa.',
      categoryId: categories.dog.id,
      urgency: 'normal',
      status: 'pending',
      latitude: 16.0604,
      longitude: 108.1745,
      address: 'Khu vực đường Tôn Đức Thắng, Liên Chiểu',
      district: 'Liên Chiểu',
      contactPhone: '0947158505',
      isSensitive: false,
      reporterId: reporter.id,
      createdAt: daysAgo(2),
      comments: [],
    },
    {
      title: 'Chim bồ câu bị gãy cánh rơi trước sân chung cư',
      description:
        'Nhặt được một bé bồ câu bị thương cánh phải không bay được, đã cho uống nước và đặt tạm trong hộp thoáng khí.',
      categoryId: categories.other.id,
      urgency: 'normal',
      status: 'treating',
      latitude: 16.0175,
      longitude: 108.2094,
      address: 'Khu đô thị Hòa Xuân, Cẩm Lệ',
      district: 'Cẩm Lệ',
      contactPhone: '0905333444',
      isSensitive: false,
      reporterId: reporter.id,
      assignedVolunteerId: volunteer2.id,
      createdAt: daysAgo(3),
      comments: [],
    },
    {
      title: 'Mèo Anh lông ngắn đi lạc gần Chợ Hàn',
      description:
        'Bé mèo màu xám xanh đi lạc vào sạp hàng, tình trạng sức khỏe tốt, hơi nhút nhát. Đã được trạm tiếp nhận và tìm lại chủ thành công.',
      categoryId: categories.cat.id,
      urgency: 'normal',
      status: 'rescued',
      latitude: 16.0683,
      longitude: 108.2244,
      address: '119 Trần Phú, Hải Châu (gần Chợ Hàn)',
      district: 'Hải Châu',
      contactPhone: '0905111222',
      isSensitive: false,
      reporterId: reporter.id,
      assignedVolunteerId: volunteer1.id,
      createdAt: daysAgo(4),
      comments: [
        {
          userId: volunteer1.id,
          content: 'Chủ bé đã đến nhận lại và xác minh đúng sổ tiêm phòng. Cảm ơn cộng đồng!',
        },
      ],
    },
    {
      title: 'Chó ta bị kẹt dưới mương thoát nước đường Ngô Quyền',
      description:
        'Nghe tiếng kêu cứu dưới mương cạn gần ngã tư, 2 bạn tình nguyện viên đã hỗ trợ kéo bé lên an toàn, kiểm tra sức khỏe ổn định và đưa về trạm chăm sóc.',
      categoryId: categories.dog.id,
      urgency: 'urgent',
      status: 'rescued',
      latitude: 16.0812,
      longitude: 108.2341,
      address: 'Đường Ngô Quyền, An Hải Bắc, Sơn Trà',
      district: 'Sơn Trà',
      contactPhone: '0905111222',
      isSensitive: false,
      reporterId: volunteer1.id,
      assignedVolunteerId: volunteer1.id,
      createdAt: daysAgo(5),
      comments: [],
    },
  ];

  for (const item of samplePosts) {
    const { comments, ...postFields } = item;
    const logs = [
      {
        oldStatus: null,
        newStatus: 'pending',
        note: 'Tạo điểm báo cáo cứu trợ',
        changedById: postFields.reporterId,
        createdAt: postFields.createdAt,
      },
    ];

    if (['accepted', 'treating', 'rescued'].includes(postFields.status)) {
      logs.push({
        oldStatus: 'pending',
        newStatus: 'accepted',
        note: 'Tình nguyện viên xác nhận tiếp nhận ca cứu hộ',
        changedById: postFields.assignedVolunteerId || admin.id,
        createdAt: new Date(postFields.createdAt.getTime() + 2 * 3600 * 1000),
      });
    }
    if (['treating', 'rescued'].includes(postFields.status)) {
      logs.push({
        oldStatus: 'accepted',
        newStatus: 'treating',
        note: 'Đã tiếp cận hiện trường và đưa đi điều trị',
        changedById: postFields.assignedVolunteerId || admin.id,
        createdAt: new Date(postFields.createdAt.getTime() + 5 * 3600 * 1000),
      });
    }
    if (postFields.status === 'rescued') {
      logs.push({
        oldStatus: 'treating',
        newStatus: 'rescued',
        note: 'Bé đã hồi phục và về nhà/trạm an toàn',
        changedById: postFields.assignedVolunteerId || admin.id,
        createdAt: new Date(postFields.createdAt.getTime() + 24 * 3600 * 1000),
      });
    }

    await prisma.rescuePost.create({
      data: {
        ...postFields,
        comments: { create: comments },
        statusLogs: { create: logs },
      },
    });
  }

  console.log(`Seeded ${samplePosts.length} rescue posts & 4 demo accounts successfully.`);
}

main()
  .catch((err) => {
    console.error(err);
    process.exit(1);
  })
  .finally(() => prisma.$disconnect());
