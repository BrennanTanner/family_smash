using System;
using System.Drawing;
using System.Drawing.Drawing2D;
using System.Drawing.Imaging;
using System.IO;

public static class FamilySpriteGenerator
{
    private const int Cell = 128;
    private const int Frames = 6;
    private const int Ground = 108;
    private static readonly Color Ink = Hex("#23223b");
    private static readonly Color Cream = Hex("#fff0da");
    private static readonly Color Skin = Hex("#f5be92");
    private static readonly Color Pants = Hex("#31405f");

    private enum Motion { Idle, Hover, Pose, Run, Jump, Attack, Special, Hurt, Shield, Charge, Recover, Dash }

    private sealed class Person
    {
        public readonly string Id;
        public readonly int Height;
        public readonly Color Shirt;
        public readonly Color Accent;
        public readonly Color Hair;
        public readonly string Prop;

        public Person(string id, int height, string shirt, string accent, string hair, string prop)
        {
            Id = id;
            Height = height;
            Shirt = Hex(shirt);
            Accent = Hex(accent);
            Hair = Hex(hair);
            Prop = prop;
        }
    }

    private static readonly Person[] People = {
        new Person("brennan", 76, "#c65059", "#ed9d89", "#583b46", "scanner"),
        new Person("wes", 59, "#4a95b6", "#afe6e0", "#593e46", "train"),
        new Person("anna-mae", 74, "#d381a9", "#ffe0a6", "#6c4458", "mae"),
        new Person("bryce", 47, "#4bb7b0", "#ffa05b", "#31405f", ""),
        new Person("blake", 75, "#5cae9f", "#d5ecb9", "#644956", "clipboard"),
        new Person("hailey", 66, "#a290d9", "#ffe0a3", "#573c50", "book"),
        new Person("mom", 51, "#a32345", "#ffd678", "#876249", "hooks"),
        new Person("dad", 77, "#304664", "#e8bf7b", "#65505a", "cane"),
        new Person("magnus", 35, "#fff5de", "#c3b2ad", "#7d5760", ""),
        new Person("brant", 75, "#b66d76", "#f6bfb7", "#66434e", ""),
        new Person("jake", 81, "#394267", "#94beff", "#554155", "pan"),
        new Person("cami", 80, "#665c58", "#fff2d6", "#543526", "glue"),
        new Person("ava", 58, "#932749", "#ffcf65", "#47281d", "magic"),
        new Person("zia", 60, "#aacba3", "#ffe68b", "#382138", "sword")
    };

    public static void Generate(string directory, bool force)
    {
        Directory.CreateDirectory(directory);
        GenerateMenu(directory);
        GenerateFaces(directory);
        int rows = Enum.GetValues(typeof(Motion)).Length;
        foreach (Person person in People)
        {
            string file = Path.Combine(directory, person.Id + ".png");
            if (!force && File.Exists(file))
            {
                Console.WriteLine("Kept " + file);
                continue;
            }

            int sheetRows = person.Id == "anna-mae" ? rows * 2 : rows;
            using (var atlas = new Bitmap(Cell * Frames, Cell * sheetRows, PixelFormat.Format32bppArgb))
            using (var g = Graphics.FromImage(atlas))
            {
                g.SmoothingMode = SmoothingMode.AntiAlias;
                g.PixelOffsetMode = PixelOffsetMode.HighQuality;
                g.Clear(Color.Transparent);
                for (int row = 0; row < sheetRows; row++)
                for (int frame = 0; frame < Frames; frame++)
                {
                    GraphicsState state = g.Save();
                    g.SetClip(new Rectangle(frame * Cell, row * Cell, Cell, Cell));
                    g.TranslateTransform(frame * Cell + Cell / 2, row * Cell + Ground);
                    Render(g, person, (Motion)(row % rows), frame, row < rows);
                    g.Restore(state);
                }
                atlas.Save(file, ImageFormat.Png);
            }
            Console.WriteLine("Wrote " + file);
        }
    }

    public static void GenerateMenu(string directory)
    {
        foreach (string folder in new[] { "tiles", "selected" })
        {
            string path = Path.Combine(directory, folder);
            Directory.CreateDirectory(path);
            bool tile = folder == "tiles";
            int count = tile ? 1 : Frames;
            foreach (Person person in People)
            {
                string file = Path.Combine(path, person.Id + ".png");
                if (File.Exists(file)) continue;
                using (var atlas = new Bitmap(Cell * count, Cell, PixelFormat.Format32bppArgb))
                using (var g = Graphics.FromImage(atlas))
                {
                    g.SmoothingMode = SmoothingMode.AntiAlias;
                    g.PixelOffsetMode = PixelOffsetMode.HighQuality;
                    for (int i = 0; i < count; i++)
                    {
                        GraphicsState state = g.Save();
                        g.TranslateTransform(i * Cell + Cell / 2, tile ? 118 : Ground);
                        if (tile) {
                            float zoom = person.Id == "dad" ? 1.19f : 1.28f;
                            g.ScaleTransform(zoom,zoom);
                        }
                        Render(g, person, Motion.Pose, Frames - 1, true, tile ? 0 : i);
                        g.Restore(state);
                    }
                    atlas.Save(file, ImageFormat.Png);
                }
            }
        }
    }

    private static void Render(Graphics g, Person person, Motion motion, int frame, bool carryingMae, int selectedFrame = 0)
    {
        float progress = frame / (float)(Frames - 1);
        float cycle = (float)Math.Sin(frame * Math.PI * 2 / Frames);
        float hop = (float)Math.Sin(progress * Math.PI);
        float lift = 0, lean = 0, squash = 1, stride = 0, reach = 0, armUp = 0;
        switch (motion)
        {
            case Motion.Idle: lift = .7f * (cycle + 1); break;
            case Motion.Hover: lift = Math.Abs(cycle) * 7; lean = cycle * 7; armUp = 7 + cycle * 8; break;
            case Motion.Pose: lift = hop * 4; lean = -progress * 6; armUp = progress * 22; break;
            case Motion.Run: lift = Math.Abs(cycle) * 3; lean = 10; stride = cycle * 12; break;
            case Motion.Jump: lean = 5; stride = 6 * cycle; armUp = 8; break;
            case Motion.Attack: lean = 15 * hop; reach = 23 * hop; armUp = 8 * hop; break;
            case Motion.Special: lean = 14 * hop; reach = 24 * hop; armUp = 16 * hop; break;
            case Motion.Hurt: lean = -24 * (1 - progress); stride = -6; armUp = 9; break;
            case Motion.Shield: squash = .83f; reach = 4; armUp = 5; break;
            case Motion.Charge: lean = -8; squash = .88f; reach = -5; armUp = 4 + cycle * 2; break;
            case Motion.Recover: lean = -12; armUp = 20; stride = 5; break;
            case Motion.Dash: lean = 13; squash = .93f; stride = cycle * 13; reach = 11; break;
        }

        if (selectedFrame > 0)
        {
            float sway = (float)Math.Sin(selectedFrame * Math.PI * 2 / Frames);
            lift += 1.8f * (1 - (float)Math.Cos(selectedFrame * Math.PI * 2 / Frames));
            armUp += 4 * sway;
            lean += 3 * sway;
        }
        g.TranslateTransform(0, -lift);
        g.TranslateTransform(0, -person.Height * .28f);
        g.RotateTransform(lean);
        g.ScaleTransform(1, squash);
        g.TranslateTransform(0, person.Height * .28f);

        if (person.Id == "bryce") DrawCar(g, person, motion, frame, cycle);
        else if (person.Id == "magnus") DrawDog(g, person, motion, cycle, stride);
        else DrawPerson(g, person, motion, progress, stride, reach, armUp, carryingMae);
    }

    private static void DrawPerson(Graphics g, Person p, Motion motion, float progress, float stride, float reach, float armUp, bool carryingMae)
    {
        float h = p.Height;
        float shoulder = -h * .53f;
        float hip = -h * .26f;
        float headRadius = h < 65 && p.Id != "mom" ? 12 : 14;
        float head = -h + headRadius + (p.Id == "jake" ? 12 : p.Id == "dad" || p.Id == "wes" ? 4 : 0);
        if (p.Id == "cami" || p.Id == "hailey" || p.Id == "ava" || p.Id == "dad")
        {
            shoulder = head + headRadius + 2;
            Box(g, -5, head + headRadius * .6f, 10, shoulder - head - headRadius * .6f + 3, 2, Skin);
        }
        float bodyWidth = p.Id == "dad" ? 24 : p.Id == "jake" ? 31 : h < 65 ? 24 : 28;
        if (p.Id=="mom") {
            bodyWidth=33;
            hip=-10;
            stride*=.67f;
        }
        float shortArms = p.Id == "mom" ? .7f : 1;
        float frontX = bodyWidth / 2 + (5 + reach) * shortArms - stride * .24f;
        float frontY = shoulder + (13 - armUp) * shortArms - stride * .1f;
        float backX = -bodyWidth / 2 - 4 + stride * .32f;
        float backY = shoulder + (14 + stride * .35f - (motion == Motion.Pose ? 3 : 0)) * shortArms;
        if (p.Id == "zia" || p.Id == "dad" || p.Id == "cami")
            frontX -= reach * .69f;
        float rearFoot = -9 - stride, frontFoot = 10 + stride;
        float rearLift = Math.Max(0, stride) * .35f, frontLift = Math.Max(0, -stride) * .35f;

        Limb(g, Pants, -7, hip - 2, rearFoot, -6 - rearLift, p.Id=="dad" ? 7 : 8);
        Limb(g, Hex("#465477"), 8, hip - 2, frontFoot, -6 - frontLift, p.Id=="dad" ? 7 : 9);
        Box(g, rearFoot - 5, -9 - rearLift, 13, 8, 3, Ink);
        Box(g, frontFoot - 5, -9 - frontLift, 14, 8, 3, p.Id == "zia" ? p.Accent : Ink);
        Limb(g, p.Shirt, -bodyWidth / 2 + 3, shoulder + 4, backX, backY, p.Id=="dad" ? 6 : 7 * shortArms + 1);
        Oval(g, backX, backY, 4, 4.2f, Skin);
        if (p.Id == "mom")
        {
            float x = backX - 5, y = backY - 2;
            Line(g, Hex("#e43371"), 2.8f, x, y, x-7, y+15, x-14, y+12);
            Oval(g, x, y, 12, 11, Hex("#bb1952"));
            for (int i = -1; i <= 1; i++) {
                Line(g, Hex("#ff8fbc"), 2, x-8, y-5+i*3, x, y-1+i*3, x+7, y+5+i*3);
                Line(g, Hex("#ff4584"), 2, x-5+i*3, y+8, x+5+i*3, y-8);
            }
        }
        if (p.Id == "dad")
        {
            Limb(g, Ink, backX+2, backY-6, backX-11, backY+22, 3);
            Line(g, p.Accent, 3, backX-1, backY-7, backX+3, backY-5);
        }
        if (p.Id == "cami")
        {
            GraphicsState hand = g.Save();
            g.TranslateTransform(backX-1, backY);
            g.RotateTransform(-30);
            if (motion == Motion.Attack) GlueGun(g);
            else Paintbrush(g);
            g.Restore(hand);
        }

        if (p.Id == "anna-mae")
        {
            Poly(g, p.Shirt, -11, shoulder + 3, 11, shoulder + 3, 20, hip + 6, -17, hip + 6);
            Line(g, p.Accent, 2, -15, hip + 1, 18, hip + 1);
        }
        else Box(g, -bodyWidth / 2, shoulder, bodyWidth, hip - shoulder + 4, 5, p.Shirt);

        switch (p.Id)
        {
            case "brennan":
                Line(g, p.Accent, 2, 2, shoulder + 2, 2, hip + 1);
                Box(g, 5, shoulder + 6, 7, 6, 1, Cream);
                break;
            case "wes":
                Box(g, -10, shoulder + 9, 20, 13, 3, Hex("#366681"));
                Line(g, p.Accent, 2, -8, shoulder + 2, -8, shoulder + 16);
                Line(g, p.Accent, 2, 8, shoulder + 2, 8, shoulder + 16);
                break;
            case "blake":
                Line(g, p.Accent, 1.7f, -5, shoulder + 3, -4, shoulder + 12);
                Line(g, p.Accent, 1.7f, 5, shoulder + 3, 6, shoulder + 12);
                break;
            case "hailey":
                Line(g, Cream, 2, -5, shoulder + 2, 1, shoulder + 10);
                Line(g, Cream, 2, 8, shoulder + 2, 1, shoulder + 10);
                break;
            case "mom":
                Line(g, p.Accent, 2, -9, shoulder + 9, 9, shoulder + 9);
                Line(g, p.Accent, 2, -9, shoulder + 15, 9, shoulder + 15);
                break;
            case "dad":
                foreach (int x in new[] {-6,6}) Line(g,Hex("#a5c5d9"),3,x,shoulder+2,x,hip+2);
                for (int i=4; i<=24; i+=5) Dot(g,0,shoulder+i,1.1f,Cream);
                break;
            case "brant":
                Poly(g, p.Accent, -10, shoulder + 6, 10, shoulder + 3, 10, shoulder + 9, -10, shoulder + 13);
                break;
            case "jake":
                Poly(g, Cream, -6, shoulder, 8, shoulder, 2, hip - 2);
                Poly(g, Hex("#4669af"), 1, shoulder + 2, 6, shoulder + 3, 4, hip - 4, 1, hip - 2);
                Box(g, 7, shoulder + 10, 8, 5, 1, p.Accent);
                break;
            case "cami":
                for (int i=4; i<=20; i+=8) Line(g, p.Accent, 4, -12, shoulder+i, 12, shoulder+i);
                break;
            case "ava":
                Poly(g, p.Accent, -2, shoulder + 5, 6, shoulder + 5, 2, shoulder + 11, 6, shoulder + 11, -3, shoulder + 20, -1, shoulder + 13, -5, shoulder + 13);
                break;
            case "zia":
                Poly(g, p.Accent, -15, shoulder + 1, 13, shoulder - 2, 10, shoulder + 6, -8, shoulder + 10);
                break;
        }

        DrawHead(g,p,motion,head,headRadius);

        Limb(g, p.Shirt, bodyWidth / 2 - 4, shoulder + 5, frontX, frontY, p.Id=="dad" ? 6 : 8 * shortArms + 1);
        Oval(g, frontX, frontY, 4.6f, 4.3f, Skin);
        if (p.Prop != "mae" || carryingMae) DrawProp(g, p, frontX, frontY, motion);
        if (motion == Motion.Pose && progress > .55f)
        {
            Spark(g, -21, head - 4, 4, p.Accent);
            Spark(g, 24, head - 11, 6, p.Accent);
        }
    }

    private static void DrawHead(Graphics g, Person p, Motion motion, float head, float headRadius)
    {
        if (p.Id == "anna-mae" || p.Id == "hailey" || p.Id == "cami" || p.Id == "mom")
            Oval(g, -headRadius + 2, head - 8, 7, 8, p.Hair);
        if (p.Id == "mom")
            Oval(g, -headRadius + 2, head+4, 8, 13, p.Hair);
        if (p.Id == "ava" || p.Id == "zia")
            Poly(g, p.Hair, -11, head - 7, -17, head + 1, -15, head + 12, -5, head + 3);

        Oval(g, 1, head, headRadius, headRadius * .91f, Skin);
        Poly(g, p.Hair, -headRadius + 1, head - 2, -headRadius + 2, head - 9,
            -4, head - headRadius, 8, head - headRadius + 1, 14, head - 7,
            8, head - 5, 2, head - 8, -3, head - 3);
        if (p.Id == "dad")
        {
            Poly(g,p.Accent,-14,head-8,-11,head-21,-7,head-23,0,head-19,8,head-23,12,head-21,15,head-8);
            Line(g,Hex("#713b24"),4,-13,head-13,1,head-12,14,head-13);
            Dot(g,4,head-12,1.8f,Hex("#ffda78"));
            Poly(g,Hex("#cb8c4a"),-23,head-14,-14,head-10,4,head-9,16,head-10,23,head-14,
                22,head-9,16,head-6,0,head-5,-16,head-6,-22,head-9);
        }
        if (p.Id == "wes")
        {
            Box(g, -headRadius + 1, head - headRadius - 3, headRadius * 2 - 2, 8, 3, p.Accent);
            Box(g, -headRadius, head - 7, headRadius * 2 + 7, 4, 1, p.Shirt);
        }
        if (p.Id == "jake")
        {
            Oval(g, -6, head - 17, 7, 7, Cream);
            Oval(g, 2, head - 21, 8, 7, Cream);
            Oval(g, 10, head - 17, 7, 6, Cream);
            Box(g, -11, head - 15, 26, 7, 2, Cream);
        }

        bool glasses = p.Id == "brennan" || p.Id == "wes" || p.Id == "mom" || p.Id == "blake";
        if (glasses)
        {
            Box(g, -4, head - 2, 8, 6, 2, Hex("#fff0c8"));
            Box(g, 7, head - 2, 8, 6, 2, Hex("#fff0c8"));
            Line(g, Ink, 1.25f, 4, head + 1, 7, head + 1);
        }
        Dot(g, 1, head + 1, 1.3f, Ink);
        Dot(g, 11, head + 1, 1.3f, Ink);
        if (motion == Motion.Pose || motion == Motion.Hover)
            Line(g, Ink, 1.3f, 4, head + 6, 7, head + 7, 10, head + 5);
        else Line(g, Ink, 1.25f, 5, head + 6, 10, head + 6);
    }

    // Each HUD portrait has its own transparent PNG. Never redraw an edited portrait.
    public static void GenerateFaces(string directory)
    {
        string folder = Path.Combine(directory,"faces");
        Directory.CreateDirectory(folder);
        foreach (Person p in People)
        {
            string file = Path.Combine(folder,p.Id+".png");
            if (File.Exists(file)) continue;
            using (var img = new Bitmap(128,128,PixelFormat.Format32bppArgb))
            using (var g = Graphics.FromImage(img))
            {
                g.SmoothingMode = SmoothingMode.AntiAlias;
                g.TranslateTransform(64,64);
                if (p.Id == "bryce") {
                    g.ScaleTransform(1.5f,1.5f);
                    g.TranslateTransform(0,23);
                    DrawCar(g,p,Motion.Idle,0,0);
                } else if (p.Id == "magnus") {
                    g.ScaleTransform(3.5f,3.5f);
                    g.TranslateTransform(-16,24);
                    DrawDogHead(g,p);
                } else {
                    float zoom = p.Id=="dad" ? 2.51f : p.Id=="jake" ? 2.88f : 3.13f;
                    g.ScaleTransform(zoom,zoom);
                    if (p.Id=="dad") g.TranslateTransform(0,5);
                    if (p.Id=="wes") g.TranslateTransform(-3,2);
                    if (p.Id=="cami" || p.Id=="anna-mae" || p.Id=="hailey" || p.Id=="mom") g.TranslateTransform(2,0);
                    DrawHead(g,p,Motion.Pose,p.Id=="jake" ? 7 : 0,14);
                }
                img.Save(file,ImageFormat.Png);
            }
        }
    }

    private static void Paintbrush(Graphics g)
    {
        Limb(g, Hex("#28d5bd"), 0, 4, 0, -17, 3);
        Box(g, -3, -20, 6, 8, 1, Hex("#ffbd53"));
        Poly(g, Hex("#ad6237"), -3,-19, -5,-26, 1,-31, 5,-26, 3,-19);
        Poly(g, Hex("#ff4088"), -5,-25, -3,-31, 2,-35, 5,-26, 2,-23, 0,-26);
    }

    private static void GlueGun(Graphics g)
    {
        Limb(g, Cream, -10,-9, 1,-9, 2);
        Box(g, -2, -9, 5, 13, 2, Hex("#af2748"));
        Box(g, -4, -14, 17, 10, 3, Hex("#ff4a78"));
        Poly(g, Hex("#ffcf65"), 12,-12, 21,-9, 12,-6);
        Dot(g, 4,-9, 2, Cream);
    }

    private static void DrawProp(Graphics g, Person p, float x, float y, Motion motion)
    {
        if (p.Prop == "") return;
        GraphicsState state = g.Save();
        g.TranslateTransform(x, y);
        bool swing = motion == Motion.Attack || motion == Motion.Special;
        g.RotateTransform(swing ? 22 : -10);
        switch (p.Prop)
        {
            case "scanner":
                Box(g, 1, -13, 11, 11, 2, Pants);
                Box(g, 6, -12, 6, 4, 1, p.Accent);
                break;
            case "train":
                Box(g, 0, -8, 19, 8, 2, Hex("#ce6657"));
                Box(g, 3, -14, 7, 7, 1, p.Accent);
                Dot(g, 5, 0, 2.5f, Ink);
                Dot(g, 14, 0, 2.5f, Ink);
                break;
            case "mae":
                Oval(g, 4, 0, 9, 12, Hex("#b59ae1"));
                Oval(g, 5, -7, 6, 5, Skin);
                Dot(g, 6, -7, 1, Ink);
                Line(g, Cream, 1.2f, -3, 0, 8, 6);
                break;
            case "clipboard":
            case "book":
                Box(g, 0, -12, 12, 15, 1, p.Prop == "book" ? Hex("#53917e") : Hex("#99684d"));
                Box(g, 2, -11, 8, 10, 1, Cream);
                Line(g, p.Shirt, 1.2f, 3, -7, 8, -7);
                Line(g, p.Shirt, 1.2f, 3, -4, 7, -4);
                break;
            case "cane":
                g.RotateTransform(swing ? 22 : 31);
                Limb(g, Hex("#7c4942"), 0,-5, 0,6, 3);
                Line(g, Ink, 4, 0,5,-3,9,-7,8,-8,5);
                Poly(g, Hex("#ceeaff"), -2,-6, -1,-29, 0,-35, 2,-6);
                Line(g, p.Accent, 3, -3,-6, 3,-6);
                break;
            case "magic":
                if (swing || motion == Motion.Pose || motion == Motion.Hover ||
                    motion == Motion.Charge || motion == Motion.Recover) {
                    Dot(g, 0, 0, 9, Hex("#7620bd"));
                    Dot(g, 0, 0, 7, Hex("#ee57fa"));
                    Oval(g, 0, 0, 5, 5, Skin);
                    Spark(g, 4, -4, 5, Cream);
                    Spark(g, -8, -7, 3, p.Accent);
                }
                break;
            case "pan":
                Limb(g, Hex("#71859a"), 0, 1, 8, -9, 4);
                Oval(g, 11, -12, 8, 6, Hex("#616f87"));
                break;
            case "glue":
                if (motion == Motion.Attack) { g.RotateTransform(21); Paintbrush(g); }
                else GlueGun(g);
                break;
            case "hooks":
                g.ScaleTransform(.76f,.76f);
                for(int i=0; i<2; i++) {
                    g.RotateTransform(i == 0 ? 19 : 20);
                    Color hook = i == 0 ? p.Accent : Hex("#51f3ed");
                    Limb(g, hook, 0,3, 0,-26, 3);
                    Line(g, hook, 3, 0,-26, 2,-29, 5,-26, 4,-23);
                }
                break;
            case "sword":
                g.RotateTransform(swing ? 12 : 25);
                Limb(g, Hex("#9a418b"), 0, 6, 0,-9, 4);
                Line(g, Hex("#ff57bc"), 2, 0,6,-6,10,-9,16);
                Poly(g, Hex("#966bff"), -4,-9,-5,-17,-3,-34,0,-43,4,-33,5,-17,4,-9);
                Poly(g, Hex("#52fcff"), -4,-10,-4,-20,3,-27,4,-12);
                Poly(g, Hex("#ff71ca"), -3,-32,0,-43,4,-33,-3,-27);
                Line(g, Cream, 1.6f, 3,-12,2,-34,0,-41);
                Poly(g,p.Accent,-10,-14,0,-10,10,-14,4,-7,-4,-7);
                Dot(g,0,-10,2.3f,Hex("#24dfff"));
                Spark(g, -1,-25,3,Cream);
                break;
        }
        g.Restore(state);
    }

    private static void DrawCar(Graphics g, Person p, Motion motion, int frame, float cycle)
    {
        float spring = motion == Motion.Run || motion == Motion.Dash ? cycle * 2 : cycle * .6f;
        Box(g, -38, -30 + spring, 77, 23, 6, p.Shirt);
        Poly(g, p.Shirt, -30, -28 + spring, -23, -44 + spring, 13, -44 + spring, 28, -28 + spring);
        Poly(g, Hex("#b9e2f6"), -22, -31 + spring, -17, -41 + spring, -4, -41 + spring, -4, -31 + spring);
        Poly(g, Hex("#b9e2f6"), 1, -31 + spring, 1, -41 + spring, 10, -41 + spring, 21, -31 + spring);
        Line(g, p.Accent, 3, -35, -22 + spring, 35, -22 + spring);
        Box(g, 29, -24 + spring, 9, 6, 2, Cream);
        Box(g, -38, -24 + spring, 5, 6, 1, Hex("#fa7771"));
        foreach (int x in new[] { -22, 23 })
        {
            Oval(g, x, -9, 8.5f, 8.5f, Pants);
            Dot(g, x, -9, 4, Cream);
            float angle = frame * 1.03f;
            Line(g, Ink, 1, x, -9, x + (float)Math.Cos(angle) * 3, -9 + (float)Math.Sin(angle) * 3);
        }
        if (motion == Motion.Pose || motion == Motion.Hover)
            Spark(g, 43, -31 + spring, 7, p.Accent);
    }

    private static void DrawDog(Graphics g, Person p, Motion motion, float cycle, float stride)
    {
        Oval(g, -7, -15, 19, 10, p.Shirt);
        Limb(g, p.Shirt, -24, -17, -30, -27 + cycle * 4, 5);
        foreach (int x in new[] { -20, -12, 6, 15 })
            Limb(g, p.Shirt, x, -10, x + stride * (x % 3 == 0 ? -.44f : .44f), -3, 5);
        bool bite = motion==Motion.Attack || motion==Motion.Special;
        if (bite) Limb(g,p.Shirt,8,-12,27,-9+cycle*5,6);
        DrawDogHead(g,p,bite);
        if (motion == Motion.Pose || motion == Motion.Hover)
            Spark(g, 32, -31, 5, Hex("#ffe28e"));
    }

    private static Color Hex(string value) { return ColorTranslator.FromHtml(value); }

    private static void Oval(Graphics g, float x, float y, float rx, float ry, Color fill)
    {
        using (var brush = new SolidBrush(fill))
        using (var outline = new Pen(Ink, 1.7f))
        {
            var rect = new RectangleF(x - rx, y - ry, rx * 2, ry * 2);
            g.FillEllipse(brush, rect);
            g.DrawEllipse(outline, rect);
        }
    }

    private static void DrawDogHead(Graphics g, Person p, bool bite=false)
    {
        Oval(g, 13, -23, 13, 11, p.Shirt);
        Oval(g, 7, -28, 5, 8, p.Accent);
        Oval(g, 20, -29, 5, 6, p.Accent);
        Oval(g, 23, -19, 8, 6, Cream);
        Dot(g, 26, -21, 2.6f, Ink);
        Dot(g, 16, -25, 1.7f, Ink);
        Dot(g, 23, -25, 1.4f, Ink);
        Dot(g, 15, -22, 1.4f, p.Hair);
        Dot(g, 21, -22, 1.1f, p.Hair);
        Line(g, Hex("#6fb7d3"), 3, 7, -15, 18, -13);
        float jaw=bite ? -9 : -13;
        Oval(g,24,(-17+jaw)/2,8,(-17-jaw)*-.5f+1,Hex("#55233e"));
        Line(g,Hex("#ff7590"),2,21,jaw,26,jaw);
        foreach (int x in new[] {19,25,30})
            Poly(g,Cream,x-2,-18,x+2,-18,x,-12+(x==25 ? -2 : 0));
    }

    private static void Dot(Graphics g, float x, float y, float r, Color fill)
    {
        using (var brush = new SolidBrush(fill)) g.FillEllipse(brush, x - r, y - r, r * 2, r * 2);
    }

    private static void Box(Graphics g, float x, float y, float w, float h, float r, Color fill)
    {
        using (var path = new GraphicsPath())
        using (var brush = new SolidBrush(fill))
        using (var outline = new Pen(Ink, 1.6f))
        {
            float d = Math.Min(Math.Min(w, h), r * 2);
            path.AddArc(x, y, d, d, 180, 90);
            path.AddArc(x + w - d, y, d, d, 270, 90);
            path.AddArc(x + w - d, y + h - d, d, d, 0, 90);
            path.AddArc(x, y + h - d, d, d, 90, 90);
            path.CloseFigure();
            g.FillPath(brush, path);
            g.DrawPath(outline, path);
        }
    }

    private static PointF[] Points(float[] values)
    {
        var points = new PointF[values.Length / 2];
        for (int i = 0; i < points.Length; i++) points[i] = new PointF(values[2 * i], values[2 * i + 1]);
        return points;
    }

    private static void Poly(Graphics g, Color fill, params float[] values)
    {
        var points = Points(values);
        using (var brush = new SolidBrush(fill))
        using (var outline = new Pen(Ink, 1.5f) { LineJoin = LineJoin.Round })
        {
            g.FillPolygon(brush, points);
            g.DrawPolygon(outline, points);
        }
    }

    private static void Line(Graphics g, Color color, float width, params float[] values)
    {
        using (var pen = new Pen(color, width) { StartCap = LineCap.Round, EndCap = LineCap.Round, LineJoin = LineJoin.Round })
            g.DrawLines(pen, Points(values));
    }

    private static void Limb(Graphics g, Color fill, float x, float y, float endX, float endY, float width)
    {
        Line(g, Ink, width + 2.8f, x, y, endX, endY);
        Line(g, fill, width, x, y, endX, endY);
    }

    private static void Spark(Graphics g, float x, float y, float r, Color fill)
    {
        Poly(g, fill, x, y - r, x + 1, y - 1, x + r, y, x + 1, y + 1,
            x, y + r, x - 1, y + 1, x - r, y, x - 1, y - 1);
    }
}
